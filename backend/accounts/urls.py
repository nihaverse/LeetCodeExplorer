from django.urls import path

from .views import csrf_view, google_login_view, google_redirect_view, logout_view, me_view, refresh_view

urlpatterns = [
    path("csrf/", csrf_view, name="csrf"),
    path("google/", google_login_view, name="google-login"),
    path("logout/", logout_view, name="logout"),
    path("token/refresh/", refresh_view, name="token-refresh"),
    path("me/", me_view, name="me"),
    path("google/redirect/", google_redirect_view, name="google-redirect"),
]
