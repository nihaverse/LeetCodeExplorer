import hmac

from rest_framework import status
from rest_framework.decorators import (
    api_view,
    authentication_classes,
    permission_classes,
)
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import UserSerializer
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.exceptions import TokenError
from django.conf import settings

from django.middleware.csrf import get_token
from rest_framework.authentication import CSRFCheck
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework_simplejwt.exceptions import InvalidToken
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from rest_framework_simplejwt.token_blacklist.models import (
    BlacklistedToken,
    OutstandingToken,
)
from django.db import IntegrityError, transaction
from google.auth.exceptions import TransportError
from django.http import HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST


User = get_user_model()


def tokens_for(user):
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


def set_refresh_cookie(response, refresh_token):
    response.set_cookie(
        settings.REFRESH_COOKIE_NAME,
        refresh_token,
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path=settings.REFRESH_COOKIE_PATH,
    )


def clear_refresh_cookie(response):
    response.delete_cookie(
        settings.REFRESH_COOKIE_NAME,
        path=settings.REFRESH_COOKIE_PATH,
        samesite=settings.COOKIE_SAMESITE,
    )


def auth_response(user, status_code=status.HTTP_200_OK):
    tokens = tokens_for(user)
    response = Response(
        {"user": UserSerializer(user).data, "access": tokens["access"]},
        status=status_code,
    )
    set_refresh_cookie(response, tokens["refresh"])
    return response

def enforce_csrf(request):
    # DRF skips CSRF unless SessionAuthentication is used, so check it by hand.
    check = CSRFCheck(lambda req: None)
    check.process_request(request)
    reason = check.process_view(request, None, (), {})
    if reason:
        raise PermissionDenied(f"CSRF Failed: {reason}")


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def login_view(request):
    email = str(request.data.get("email", "")).strip().lower()
    password = request.data.get("password", "")

    user = authenticate(request, username=email, password=password)
    if user is None:
        return Response(
            {"error": "Invalid email or password."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    # login_view mein, purane return ki jagah:
    return auth_response(user)

@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def csrf_view(request):
    return Response({"csrfToken": get_token(request)})


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def refresh_view(request):
    enforce_csrf(request)

    token = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
    if not token:
        return Response(
            {"error": "Not logged in."}, status=status.HTTP_401_UNAUTHORIZED
        )

    serializer = TokenRefreshSerializer(data={"refresh": token})
    try:
        serializer.is_valid(raise_exception=True)
    except (TokenError, InvalidToken, AuthenticationFailed, User.DoesNotExist):
        response = Response(
            {"error": "Session expired. Please log in again."},
            status=status.HTTP_401_UNAUTHORIZED,
        )
        clear_refresh_cookie(response)
        return response

    data = serializer.validated_data
    response = Response({"access": data["access"]})
    set_refresh_cookie(response, data["refresh"])
    return response


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def logout_view(request):
    enforce_csrf(request)

    token = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
    if token:
        try:
            RefreshToken(token).blacklist()
        except TokenError:
            pass  # already expired or blacklisted: logged out either way

    response = Response(status=status.HTTP_204_NO_CONTENT)
    clear_refresh_cookie(response)
    return response

@api_view(["GET"])
def me_view(request):
    # Default auth (JWT) and permission (IsAuthenticated) already apply here.
    return Response(UserSerializer(request.user).data)

def revoke_all_refresh_tokens(user):
    for token in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=token)

class GoogleLoginError(Exception):
    def __init__(self, code, message, status_code):
        super().__init__(message)
        self.code = code  # short fixed word, safe to put in a URL
        self.message = message
        self.status_code = status_code


def google_user_from_credential(credential):
    """Verify a Google ID token and return (user, created). Raises GoogleLoginError."""
    if not settings.GOOGLE_CLIENT_ID:
        raise GoogleLoginError(
            "not_configured", "Google login is not configured.", 503
        )
    if not credential or not isinstance(credential, str):
        raise GoogleLoginError(
            "missing_credential", "Missing Google credential.", 400
        )

    try:
        # Checks the signature, the expiry and that the token was issued for our Client ID.
        info = google_id_token.verify_oauth2_token(
            credential, google_requests.Request(), settings.GOOGLE_CLIENT_ID
        )
    except TransportError:
        raise GoogleLoginError(
            "google_unavailable",
            "Could not verify with Google. Please try again.",
            503,
        )
    except ValueError:
        raise GoogleLoginError("invalid_token", "Invalid Google token.", 401)

    email = str(info.get("email", "")).strip().lower()
    if not email or info.get("email_verified") is not True:
        raise GoogleLoginError(
            "email_not_verified", "Your Google email is not verified.", 401
        )

    name = (info.get("name") or email.split("@")[0])[:150]

    user = User.objects.filter(username=email).first()
    created = False

    if user is None:
        try:
            with transaction.atomic():
                user = User.objects.create_user(
                    username=email, email=email, first_name=name
                )
            created = True
        except IntegrityError:
            # another request created this user a moment ago: use that one
            user = User.objects.get(username=email)

    if not created:
        if not user.is_active:
            raise GoogleLoginError(
                "account_disabled", "This account is disabled.", 403
            )
        if user.has_usable_password():
            # Pre-hijacking defence, see below.
            user.set_unusable_password()
            user.save(update_fields=["password"])
            revoke_all_refresh_tokens(user)

    return user, created


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def google_login_view(request):
    try:
        user, created = google_user_from_credential(request.data.get("credential"))
    except GoogleLoginError as error:
        return Response({"error": error.message}, status=error.status_code)

    return auth_response(
        user, status.HTTP_201_CREATED if created else status.HTTP_200_OK
    )



def _redirect(location):
    response = HttpResponse(status=303)  # 303: the browser follows with a GET
    response["Location"] = location
    return response


@csrf_exempt  # Google posts from another site; g_csrf_token is checked below instead
@require_POST
def google_redirect_view(request):
    body_token = request.POST.get("g_csrf_token", "")
    cookie_token = request.COOKIES.get("g_csrf_token", "")
    if not body_token or not hmac.compare_digest(body_token, cookie_token):
        return _redirect("/login?error=csrf")

    try:
        user, _created = google_user_from_credential(request.POST.get("credential"))
    except GoogleLoginError as error:
        return _redirect(f"/login?error={error.code}")

    response = _redirect("/dashboard")
    set_refresh_cookie(response, tokens_for(user)["refresh"])
    return response
