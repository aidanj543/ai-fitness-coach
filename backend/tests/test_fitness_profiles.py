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


def test_patch_fitness_profile_single_field(client_and_session):
    client, _ = client_and_session

    credentials = {
        "email": "patchsingle@example.com",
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
        "days_per_week": 3,
        "session_minutes": 45,
        "equipment_available": ["dumbbells"],
    }

    created = client.post(
        "/fitness-profiles",
        json=profile_data,
        headers=headers,
    )
    assert created.status_code == 201

    response = client.patch(
        "/fitness-profiles/me",
        json={"days_per_week": 5},
        headers=headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["days_per_week"] == 5
    assert data["fitness_goal"] == "build_muscle"
    assert data["experience_level"] == "beginner"
    assert data["session_minutes"] == 45
    assert data["equipment_available"] == ["dumbbells"]

    # Confirm the update persisted.
    get_response = client.get(
        "/fitness-profiles/me",
        headers=headers,
    )

    assert get_response.status_code == 200
    assert get_response.json()["days_per_week"] == 5


def test_patch_fitness_profile_multiple_fields(client_and_session):
    client, _ = client_and_session

    credentials = {
        "email": "patchmultiple@example.com",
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
        "days_per_week": 3,
        "session_minutes": 45,
        "equipment_available": ["dumbbells"],
    }
    created = client.post("/fitness-profiles", json=profile_data, headers=headers)
    assert created.status_code == 201

    updates = {"days_per_week": 5, "session_minutes": 60}
    expected = {**profile_data, **updates}
    response = client.patch("/fitness-profiles/me", json=updates, headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert {field: data[field] for field in expected} == expected

    get_response = client.get("/fitness-profiles/me", headers=headers)
    assert get_response.status_code == 200
    persisted = get_response.json()
    assert {field: persisted[field] for field in expected} == expected


def test_patch_fitness_profile_empty_payload(client_and_session):
    client, _ = client_and_session

    credentials = {
        "email": "patchempty@example.com",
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
        "days_per_week": 3,
        "session_minutes": 45,
        "equipment_available": ["dumbbells"],
    }
    created = client.post("/fitness-profiles", json=profile_data, headers=headers)
    assert created.status_code == 201
    original = created.json()

    response = client.patch("/fitness-profiles/me", json={}, headers=headers)
    assert response.status_code == 200
    assert response.json() == original

    get_response = client.get("/fitness-profiles/me", headers=headers)
    assert get_response.status_code == 200
    assert get_response.json() == original


def test_patch_fitness_profile_rejects_explicit_null(client_and_session):
    client, _ = client_and_session
    credentials = {
        "email": "patchnull@example.com",
        "password": "ExamplePassword123!",
    }
    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201

    login = client.post("/auth/login", json=credentials)
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    profile_data = {
        "fitness_goal": "build_muscle",
        "experience_level": "beginner",
        "days_per_week": 3,
        "session_minutes": 45,
        "equipment_available": ["dumbbells"],
    }
    created = client.post("/fitness-profiles", json=profile_data, headers=headers)
    assert created.status_code == 201

    for field in profile_data:
        response = client.patch(
            "/fitness-profiles/me",
            json={field: None},
            headers=headers,
        )
        assert response.status_code == 422, response.text


def test_patch_fitness_profile_rejects_invalid_days_per_week(client_and_session):
    client, _ = client_and_session
    credentials = {
        "email": "patchdays@example.com",
        "password": "ExamplePassword123!",
    }
    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201

    login = client.post("/auth/login", json=credentials)
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    profile_data = {
        "fitness_goal": "build_muscle",
        "experience_level": "beginner",
        "days_per_week": 3,
        "session_minutes": 45,
        "equipment_available": ["dumbbells"],
    }
    created = client.post("/fitness-profiles", json=profile_data, headers=headers)
    assert created.status_code == 201

    for days_per_week in (0, 8):
        response = client.patch(
            "/fitness-profiles/me",
            json={"days_per_week": days_per_week},
            headers=headers,
        )
        assert response.status_code == 422, response.text


def test_patch_fitness_profile_rejects_invalid_session_minutes(client_and_session):
    client, _ = client_and_session
    credentials = {
        "email": "patchduration@example.com",
        "password": "ExamplePassword123!",
    }
    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201

    login = client.post("/auth/login", json=credentials)
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    profile_data = {
        "fitness_goal": "build_muscle",
        "experience_level": "beginner",
        "days_per_week": 3,
        "session_minutes": 45,
        "equipment_available": ["dumbbells"],
    }
    created = client.post("/fitness-profiles", json=profile_data, headers=headers)
    assert created.status_code == 201

    for session_minutes in (0, 301):
        response = client.patch(
            "/fitness-profiles/me",
            json={"session_minutes": session_minutes},
            headers=headers,
        )
        assert response.status_code == 422, response.text


def test_patch_fitness_profile_returns_404_when_profile_is_missing(client_and_session):
    client, _ = client_and_session
    credentials = {
        "email": "patchmissing@example.com",
        "password": "ExamplePassword123!",
    }
    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201

    login = client.post("/auth/login", json=credentials)
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    response = client.patch(
        "/fitness-profiles/me",
        json={"days_per_week": 3},
        headers=headers,
    )
    assert response.status_code == 404, response.text
    assert response.json() == {"detail": "Fitness profile not found"}


def test_patch_fitness_profile_without_jwt(client_and_session):
    client, _ = client_and_session

    response = client.patch("/fitness-profiles/me", json={"days_per_week": 3})

    assert response.status_code == 401, response.text
    assert response.headers["www-authenticate"] == "Bearer"


def test_patch_fitness_profile_user_isolation(client_and_session):
    client, _ = client_and_session
    user_a = {
        "email": "patchusera@example.com",
        "password": "ExamplePassword123!",
    }
    user_b = {
        "email": "patchuserb@example.com",
        "password": "ExamplePassword123!",
    }

    auth_headers = []
    for user in (user_a, user_b):
        registration = client.post("/auth/register", json=user)
        assert registration.status_code == 201
        login = client.post("/auth/login", json=user)
        assert login.status_code == 200
        auth_headers.append({"Authorization": f"Bearer {login.json()['access_token']}"})
    headers_a, headers_b = auth_headers

    created = client.post(
        "/fitness-profiles",
        json={
            "fitness_goal": "build_muscle",
            "experience_level": "beginner",
            "days_per_week": 3,
            "session_minutes": 45,
            "equipment_available": ["dumbbells"],
        },
        headers=headers_b,
    )
    assert created.status_code == 201

    response = client.patch(
        "/fitness-profiles/me",
        json={"days_per_week": 4},
        headers=headers_a,
    )
    assert response.status_code == 404, response.text
    assert response.json() == {"detail": "Fitness profile not found"}

    owner_profile = client.get(
        "/fitness-profiles/me",
        headers=headers_b,
    )
    assert owner_profile.status_code == 200
    assert owner_profile.json() == created.json()
