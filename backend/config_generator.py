
import json
import re

from pathlib import Path


SUPPORTED_DATABASES = {
    "mysql",
    "postgresql",
    "sqlite",
    "mariadb",
    "mongodb"
}

SUPPORTED_DESTINATIONS = SUPPORTED_DATABASES | {"csv"}


def get_request_value(request, field, default=None):
    """Safely read values from a Pydantic request object or dictionary."""

    if isinstance(request, dict):
        return request.get(field, default)

    return getattr(request, field, default)
def sanitize_connection(connection):
    """Remove passwords, URIs and other secrets before saving config."""

    if not isinstance(connection, dict):
        return {}

    allowed_fields = {
        "host",
        "port",
        "user",
        "database",
        "authSource"
    }

    return {
        key: value
        for key, value in connection.items()
        if key in allowed_fields
    }


def validate_database_type(db_type, allowed_types):
    if not isinstance(db_type, str):
        raise ValueError("Database type must be a string.")

    db_type = db_type.lower().strip()

    if db_type not in allowed_types:
        raise ValueError(
            f"Unsupported database type: {db_type}"
        )

    return db_type


def validate_identifier(value, field_name):

    if not isinstance(value, str) or not re.fullmatch(
        r"[A-Za-z_][A-Za-z0-9_]*", value
    ):
        raise ValueError(
            f"Invalid {field_name}: {value}"
        )

    return value


def generate_pipeline_config(request):

    # -------------------------------------------------
    # 1. Read source configuration
    # -------------------------------------------------
    database = get_request_value(
        request, "database", "leafdata_test"
    )

    table = validate_identifier(
        get_request_value(request, "table", "restaurants"),
        "source table"
    )

    key_field = validate_identifier(
        get_request_value(
            request, "key_field", "restaurant_id"
        ),
        "key field"
    )

    source_type = validate_database_type(
        get_request_value(request, "source_type", "mysql"),
        SUPPORTED_DATABASES
    )

    source = {
        "type": source_type,
        "database": database,
        "key_field": key_field
    }

    if source_type == "mongodb":
        source["collection"] = validate_identifier(
            get_request_value(
                request, "source_collection", table
            ),
            "source collection"
        )
    else:
        source["table"] = table

    source_connection = sanitize_connection(
        get_request_value(request, "source_connection", {})
    )

    if source_connection:
        source["connection"] = source_connection

    # -------------------------------------------------
    # 2. Read conditional branching configuration
    # -------------------------------------------------
    condition_field = validate_identifier(
        get_request_value(
            request, "condition_field", "rating"
        ),
        "condition field"
    )

    operator = get_request_value(
        request, "operator", ">="
    )

    allowed_operators = [
        "==", "!=", ">", "<", ">=", "<="
    ]

    if operator not in allowed_operators:
        raise ValueError("Invalid condition operator.")

    condition_value = get_request_value(
        request, "condition_value", 4.0
    )

    true_path = validate_identifier(
        get_request_value(
            request, "true_path", "top_restaurants"
        ),
        "true branch name"
    )

    false_path = validate_identifier(
        get_request_value(
            request, "false_path", "other_restaurants"
        ),
        "false branch name"
    )

    if true_path == false_path:
        raise ValueError(
            "True and false branch names must be different."
        )

    # -------------------------------------------------
    # 3. Read destination database selections
    # -------------------------------------------------
    true_destination_type = validate_database_type(
        get_request_value(
            request, "true_destination_type"
        ),
        SUPPORTED_DESTINATIONS
    )

    false_destination_type = validate_database_type(
        get_request_value(
            request, "false_destination_type"
        ),
        SUPPORTED_DESTINATIONS
    )

    # -------------------------------------------------
    # 4. Build destination configurations
    # -------------------------------------------------
    destination_configs = {}

    true_destination = {
        "type": true_destination_type
    }

    if true_destination_type == "csv":

        true_destination["path"] = (
            f"output/{true_path}.csv"
        )

    else:

        true_destination["database"] = (
            get_request_value(
                request, "true_destination_database",
                "leafdata"
            )
        )

        if true_destination_type == "mongodb":

            true_destination["collection"] = (
                validate_identifier(
                    get_request_value(
                        request,
                        "true_destination_collection",
                        true_path
                    ),
                    "destination collection"
                )
            )

        else:

            true_destination["table"] = (
                validate_identifier(
                    get_request_value(
                        request,
                        "true_destination_table",
                        true_path
                    ),
                    "destination table"
                )
            )

    true_connection = sanitize_connection(
        get_request_value(
            request, "true_destination_connection", {}
        )
    )

    if true_connection:
        true_destination["connection"] = true_connection

    destination_configs[true_path] = true_destination

    # False branch
    false_destination = {
        "type": false_destination_type
    }

    if false_destination_type == "csv":

        false_destination["path"] = (
            f"output/{false_path}.csv"
        )

    else:

        false_destination["database"] = (
            get_request_value(
                request, "false_destination_database",
                "leafdata"
            )
        )

        if false_destination_type == "mongodb":

            false_destination["collection"] = (
                validate_identifier(
                    get_request_value(
                        request,
                        "false_destination_collection",
                        false_path
                    ),
                    "destination collection"
                )
            )

        else:

            false_destination["table"] = (
                validate_identifier(
                    get_request_value(
                        request,
                        "false_destination_table",
                        false_path
                    ),
                    "destination table"
                )
            )

    false_connection = sanitize_connection(
        get_request_value(
            request, "false_destination_connection", {}
        )
    )

    if false_connection:
        false_destination["connection"] = false_connection

    destination_configs[false_path] = false_destination

    # -------------------------------------------------
    # 5. Build final pipeline configuration
    # -------------------------------------------------
    config = {

        "pipeline_name": get_request_value(
            request,
            "pipeline_name",
            "database_migration"
        ),

        "source": source,

        "excluded_fields": [
            "password",
            "passwd",
            "secret",
            "token",
            "api_key"
        ],

        "transformations": [],

        "validation": [],

        "condition": {
            "field": condition_field,
            "operator": operator,
            "value": condition_value,
            "true_path": true_path,
            "false_path": false_path
        },

        "destinations": {
            true_path: true_destination_type,
            false_path: false_destination_type
        },

        "destination_configs": destination_configs,

        "error_csv": "output/errors.csv"
    }

    # -------------------------------------------------
    # 6. Save configuration
    # -------------------------------------------------
    project_root = Path(__file__).resolve().parents[1]

    config_directory = project_root / "configs"

    config_directory.mkdir(
        parents=True,
        exist_ok=True
    )

    config_path = (
        config_directory / "pipeline_config.json"
    )

    with open(
        config_path,
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            config,
            file,
            indent=4
        )

    return config
