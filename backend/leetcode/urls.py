from django.urls import path

from .views import insights_view, profile_view, topics_view

urlpatterns = [
    path("profile/<str:username>/", profile_view, name="profile"),
    path("insights/<str:username>/", insights_view, name="insights"),
    path("topics/<str:username>/", topics_view, name="topics"),
]
