from django.urls import path

from .views import (
    csrf_view,
    google_login_view,
    login_view,
    logout_view,
    me_view,
    refresh_view,
    signup_view,
)


urlpatterns = [
    path("csrf/", csrf_view, name="csrf"),
    path("signup/", signup_view, name="signup"),
    path("login/", login_view, name="login"),
    path("google/", google_login_view, name="google-login"),
    path("logout/", logout_view, name="logout"),
    path("token/refresh/", refresh_view, name="token-refresh"),
    path("me/", me_view, name="me"),
]
