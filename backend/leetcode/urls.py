from django.urls import path

from .views import insights_view, profile_view

urlpatterns = [
    path("profile/<str:username>/", profile_view, name="profile"),
    path("insights/<str:username>/", insights_view, name="insights"),
]