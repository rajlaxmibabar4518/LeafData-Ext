from pipeline.database_loader import load_to_database

config = {
    "type": "sqlite",
    "database": "destination_test.db",
    "table": "restaurants"
}

records = [
    {
        "restaurant_id": 1,
        "name": "Updated Food Hub",
        "rating": 4.8
    }
]

try:
    load_to_database(
        records,
        config,
        "restaurant_id"
    )

    print("ERROR: Approval was not enforced")

except PermissionError as e:
    print("Duplicate protection passed:", e)