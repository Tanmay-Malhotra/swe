from datetime import datetime

from models import Machine, ProductionTask, db


def test_machine_maintenance_dashboard(client, init_database, print_test_case):
    machine = Machine.query.get(1)
    task = ProductionTask(
        order_id=1,
        machine_id=machine.machine_id,
        material_id=1,
        status="Completed",
        progress=100,
        estimated_springs_produced=950,
        scheduled_at=machine.last_maintenance_at,
        completed_at=datetime.utcnow(),
    )
    db.session.add(task)
    db.session.commit()

    url = "http://127.0.0.1:5000/api/v1/machines/maintenance"
    response = client.get("/api/v1/machines/maintenance")
    actual = response.get_json()

    expected = [
        {
            "machine_id": 1,
            "name": "Coiler 1",
            "type": "Coiling",
            "status": "Active",
        }
    ]

    print_test_case(
        16,
        "Get Machine Maintenance Notifications",
        url,
        "GET",
        None,
        200,
        expected,
        response.status_code,
        actual,
    )

    assert response.status_code == 200
    assert len(actual) == 1
    assert actual[0]["machine_id"] == 1
    assert actual[0]["severity"] == "warning"
    assert actual[0]["usage_since_maintenance"] == 950


def test_record_machine_maintenance(client, init_database, print_test_case):
    url = "http://127.0.0.1:5000/api/v1/machines/1/maintenance"
    response = client.post("/api/v1/machines/1/maintenance")
    actual = response.get_json()
    expected = {"message": "Maintenance recorded for Coiler 1"}

    print_test_case(
        17,
        "Record Machine Maintenance",
        url,
        "POST",
        None,
        200,
        expected,
        response.status_code,
        actual,
    )

    assert response.status_code == 200
    assert actual["message"] == "Maintenance recorded for Coiler 1"
    assert actual["machine"]["usage_since_maintenance"] == 0