from uuid import UUID

from app.models.fitness_profile import FitnessProfile


def test_create_fitness_profile_success(client_and_session):
    client, session = client_and_session

    credentials = {
        "email": "fitnessprofile@example.com",
        "password": "ExamplePassword123!",
    }

    registration = client.post(
        "/auth/register",
        json=credentials,
    )
    assert registration.status_code == 201

    login = client.post(
        "/auth/login",
        json=credentials,
    )
    assert login.status_code == 200

    token = login.json()["access_token"]

    profile_data = {
        "fitness_goal": "build_muscle",
        "experience_level": "beginner",
        "days_per_week": 4,
        "session_minutes": 60,
        "equipment_available": ["dumbbells"],
    }

    response = client.post(
        "/fitness-profiles",
        json=profile_data,
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 201

    data = response.json()

    assert data["user_id"] == registration.json()["id"]
    assert data["fitness_goal"] == "build_muscle"
    assert data["days_per_week"] == 4
    assert data["equipment_available"] == ["dumbbells"]
    assert "id" in data
    assert "updated_at" in data


def test_create_fitness_profile_without_jwt(client_and_session):
    client, _ = client_and_session

    response = client.post(
        "/fitness-profiles",
        json={
            "fitness_goal": "build_muscle",
            "experience_level": "beginner",
            "days_per_week": 4,
            "session_minutes": 60,
            "equipment_available": ["dumbbells"],
        },
    )

    assert response.status_code == 401


def test_create_fitness_profile_with_invalid_jwt(client_and_session):
    client, _ = client_and_session

    response = client.post(
        "/fitness-profiles",
        json={
            "fitness_goal": "build_muscle",
            "experience_level": "beginner",
            "days_per_week": 4,
            "session_minutes": 60,
            "equipment_available": ["dumbbells"],
        },
        headers={"Authorization": "Bearer invalid-token"},
    )

    assert response.status_code == 401


def test_create_duplicate_fitness_profile_returns_conflict(client_and_session):
    client, _ = client_and_session
    credentials = {
        "email": "duplicateprofile@example.com",
        "password": "ExamplePassword123!",
    }

    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201

    login = client.post("/auth/login", json=credentials)
    assert login.status_code == 200

    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    profile_data = {
        "fitness_goal": "build_muscle",
        "experience_level": "beginner",
        "days_per_week": 4,
        "session_minutes": 60,
        "equipment_available": ["dumbbells"],
    }

    first = client.post("/fitness-profiles", json=profile_data, headers=headers)
    assert first.status_code == 201

    duplicate = client.post("/fitness-profiles", json=profile_data, headers=headers)
    assert duplicate.status_code == 409


def test_different_users_can_create_their_own_fitness_profiles(client_and_session):
    client, _ = client_and_session
    profile_data = {
        "fitness_goal": "build_muscle",
        "experience_level": "beginner",
        "days_per_week": 4,
        "session_minutes": 60,
        "equipment_available": ["dumbbells"],
    }

    for email in ("firstprofile@example.com", "secondprofile@example.com"):
        credentials = {"email": email, "password": "ExamplePassword123!"}
        registration = client.post("/auth/register", json=credentials)
        assert registration.status_code == 201

        login = client.post("/auth/login", json=credentials)
        assert login.status_code == 200

        token = login.json()["access_token"]
        response = client.post(
            "/fitness-profiles",
            json=profile_data,
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == 201
        assert response.json()["user_id"] == registration.json()["id"]


def test_create_fitness_profile_rejects_invalid_days_per_week(client_and_session):
    client, _ = client_and_session
    credentials = {
        "email": "invaliddaysprofile@example.com",
        "password": "ExamplePassword123!",
    }

    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201

    login = client.post("/auth/login", json=credentials)
    assert login.status_code == 200

    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    for days_per_week in (0, 8):
        response = client.post(
            "/fitness-profiles",
            json={
                "fitness_goal": "build_muscle",
                "experience_level": "beginner",
                "days_per_week": days_per_week,
                "session_minutes": 60,
                "equipment_available": ["dumbbells"],
            },
            headers=headers,
        )
        assert response.status_code == 422, response.text


def test_create_fitness_profile_rejects_invalid_session_minutes(client_and_session):
    client, _ = client_and_session
    credentials = {
        "email": "invalidminutesprofile@example.com",
        "password": "ExamplePassword123!",
    }

    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201

    login = client.post("/auth/login", json=credentials)
    assert login.status_code == 200

    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    for session_minutes in (0, 301):
        response = client.post(
            "/fitness-profiles",
            json={
                "fitness_goal": "build_muscle",
                "experience_level": "beginner",
                "days_per_week": 4,
                "session_minutes": session_minutes,
                "equipment_available": ["dumbbells"],
            },
            headers=headers,
        )
        assert response.status_code == 422, response.text


def test_create_fitness_profile_ignores_another_users_id(client_and_session):
    client, session = client_and_session
    credentials = {
        "email": "profileowner@example.com",
        "password": "ExamplePassword123!",
    }
    owner = client.post("/auth/register", json=credentials)
    assert owner.status_code == 201

    other_user = client.post(
        "/auth/register",
        json={**credentials, "email": "otherprofileuser@example.com"},
    )
    assert other_user.status_code == 201

    login = client.post("/auth/login", json=credentials)
    assert login.status_code == 200
    token = login.json()["access_token"]

    response = client.post(
        "/fitness-profiles",
        json={
            "user_id": other_user.json()["id"],
            "fitness_goal": "build_muscle",
            "experience_level": "beginner",
            "days_per_week": 4,
            "session_minutes": 60,
            "equipment_available": ["dumbbells"],
        },
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201, response.text
    profile_data = response.json()
    assert profile_data["user_id"] == owner.json()["id"]

    profile = session.get(FitnessProfile, UUID(profile_data["id"]))
    assert profile is not None
    assert profile.user_id == UUID(owner.json()["id"])



def test_get_my_fitness_profile_success(client_and_session):
    client, _ = client_and_session

    credentials = {
        "email": "getprofile@example.com",
        "password": "ExamplePassword123!",
    }

    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201

    login = client.post("/auth/login", json=credentials)
    assert login.status_code == 200

    headers = {
        "Authorization": f"Bearer {login.json()['access_token']}"
    }

    profile_data = {
        "fitness_goal": "build_muscle",
        "experience_level": "beginner",
        "days_per_week": 4,
        "session_minutes": 60,
        "equipment_available": ["dumbbells"],
    }

    created = client.post(
        "/fitness-profiles",
        json=profile_data,
        headers=headers,
    )
    assert created.status_code == 201

    response = client.get(
        "/fitness-profiles/me",
        headers=headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["id"] == created.json()["id"]
    assert data["user_id"] == registration.json()["id"]
    assert data["fitness_goal"] == "build_muscle"
    assert data["experience_level"] == "beginner"
    assert data["days_per_week"] == 4
    assert data["session_minutes"] == 60
    assert data["equipment_available"] == ["dumbbells"]
    assert "updated_at" in data


def test_get_my_fitness_profile_not_found(client_and_session):
    client, _ = client_and_session

    credentials = {
        "email": "noprofile@example.com",
        "password": "ExamplePassword123!",
    }

    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201

    login = client.post("/auth/login", json=credentials)
    assert login.status_code == 200

    headers = {
        "Authorization": f"Bearer {login.json()['access_token']}"
    }

    response = client.get(
        "/fitness-profiles/me",
        headers=headers,
    )

    assert response.status_code == 404
    assert response.json() == {
        "detail": "Fitness profile not found"
    }



def test_get_my_fitness_profile_user_isolation(client_and_session):
    client, _ = client_and_session

    user_a = {
        "email": "profileusera@example.com",
        "password": "ExamplePassword123!",
    }

    user_b = {
        "email": "profileuserb@example.com",
        "password": "ExamplePassword123!",
    }

    registration_a = client.post("/auth/register", json=user_a)
    registration_b = client.post("/auth/register", json=user_b)

    assert registration_a.status_code == 201
    assert registration_b.status_code == 201

    login_a = client.post("/auth/login", json=user_a)
    login_b = client.post("/auth/login", json=user_b)

    assert login_a.status_code == 200
    assert login_b.status_code == 200

    headers_a = {
        "Authorization": f"Bearer {login_a.json()['access_token']}"
    }

    headers_b = {
        "Authorization": f"Bearer {login_b.json()['access_token']}"
    }

    profile_data = {
        "fitness_goal": "build_muscle",
        "experience_level": "beginner",
        "days_per_week": 4,
        "session_minutes": 60,
        "equipment_available": ["dumbbells"],
    }

    created = client.post(
        "/fitness-profiles",
        json=profile_data,
        headers=headers_a,
    )

    assert created.status_code == 201

    response_b = client.get(
        "/fitness-profiles/me",
        headers=headers_b,
    )

    assert response_b.status_code == 404
    assert response_b.json() == {
        "detail": "Fitness profile not found"
    }

    # Confirm User A can still access their profile.
    response_a = client.get(
        "/fitness-profiles/me",
        headers=headers_a,
    )

    assert response_a.status_code == 200
    assert response_a.json()["id"] == created.json()["id"]
    assert response_a.json()["user_id"] == registration_a.json()["id"]



def test_get_my_fitness_profile_without_jwt(client_and_session):
    client, _ = client_and_session

    response = client.get("/fitness-profiles/me")

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
