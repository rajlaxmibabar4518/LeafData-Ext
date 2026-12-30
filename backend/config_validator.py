
import re

from connectors.database_connector import get_database_connection


SUPPORTED_DATABASES = {
    "mysql",
    "postgresql",
    "sqlite",
    "mariadb",
    "mongodb"
}

SUPPORTED_DESTINATIONS = SUPPORTED_DATABASES | {"csv"}

IDENTIFIER_PATTERN = r"^[A-Za-z_][A-Za-z0-9_]*$"


def is_valid_identifier(value):
    return (
        isinstance(value, str)
        and bool(re.fullmatch(IDENTIFIER_PATTERN, value))
    )


# -------------------------------------------------
# Retrieve database schema
# -------------------------------------------------
def get_database_schema(source):

    db_type = source.get("type", "").lower()
    database = source.get("database")
    connection_details = source.get("connection", {})

    connection = get_database_connection(
        db_type,
        database,
        connection_details
    )

    cursor = None

    try:

        # -------------------------------------------------
        # MongoDB schema discovery
        # -------------------------------------------------
        if db_type == "mongodb":

            # Accept either collection or table
            collection_name = (
                source.get("collection")
                or source.get("table")
            )

            if not is_valid_identifier(collection_name):
                raise ValueError("Invalid MongoDB collection name.")

            # Check whether collection exists
            if collection_name not in connection.list_collection_names():
                raise ValueError(
                    f"MongoDB collection '{collection_name}' does not exist."
                )

            collection = connection[collection_name]

            # Retrieve one document to identify fields
            sample = collection.find_one({}, {"_id": 0})

            if sample is None:
                raise ValueError(
                    f"MongoDB collection '{collection_name}' is empty."
                )

            # Return schema in the format expected by validator
            return {
                collection_name: {
                    key: type(value).__name__
                    for key, value in sample.items()
                }
            }

        # -------------------------------------------------
        # Relational database schema discovery
        # -------------------------------------------------
        table_name = source.get("table")

        if not is_valid_identifier(table_name):
            raise ValueError("Invalid source table name.")

        cursor = connection.cursor()

        # -------------------------------------------------
        # MySQL and MariaDB
        # -------------------------------------------------
        if db_type in ("mysql", "mariadb"):

            cursor.execute("SHOW TABLES")

            tables = {
                row[0] for row in cursor.fetchall()
            }

            if table_name not in tables:
                raise ValueError(
                    f"Table '{table_name}' does not exist."
                )

            cursor.execute(f"DESCRIBE `{table_name}`")

            columns = cursor.fetchall()

            return {
                table_name: [
                    {
                        "name": row[0],
                        "type": row[1],
                        "nullable": row[2],
                        "key": row[3]
                    }
                    for row in columns
                ]
            }

        # -------------------------------------------------
        # SQLite
        # -------------------------------------------------
        elif db_type == "sqlite":

            cursor.execute(
                f'PRAGMA table_info("{table_name}")'
            )

            columns = cursor.fetchall()

            if not columns:
                raise ValueError(
                    f"SQLite table '{table_name}' does not exist."
                )

            return {
                table_name: [
                    {
                        "name": row[1],
                        "type": row[2],
                        "nullable": not bool(row[3]),
                        "key": "PRI" if row[5] else ""
                    }
                    for row in columns
                ]
            }

        # -------------------------------------------------
        # PostgreSQL
        # -------------------------------------------------
        elif db_type == "postgresql":

            cursor.execute(
                """
                SELECT
                    column_name,
                    data_type,
                    is_nullable
                FROM information_schema.columns
                WHERE table_name = %s
                  AND table_schema = current_schema()
                ORDER BY ordinal_position
                """,
                (table_name,)
            )

            columns = cursor.fetchall()

            if not columns:
                raise ValueError(
                    f"PostgreSQL table '{table_name}' does not exist "
                    "in the current schema."
                )

            return {
                table_name: [
                    {
                        "name": row[0],
                        "type": row[1],
                        "nullable": row[2] == "YES",
                        "key": ""
                    }
                    for row in columns
                ]
            }

        else:
            raise ValueError(
                f"Unsupported source database: {db_type}"
            )

    finally:

        if cursor is not None:
            cursor.close()

        # MongoDB connection is a Database object.
        # Close its underlying MongoClient instead.
        if db_type == "mongodb":
            connection.client.close()
        else:
            connection.close()


# -------------------------------------------------
# Validate pipeline configuration
# -------------------------------------------------
def validate_pipeline_config(config):

    if not isinstance(config, dict):
        raise ValueError(
            "Pipeline configuration must be an object."
        )

    # -------------------------------------------------
    # Pipeline name
    # -------------------------------------------------
    if not config.get("pipeline_name"):
        raise ValueError("Pipeline name is required.")

    # -------------------------------------------------
    # Source configuration
    # -------------------------------------------------
    source = config.get("source")

    if not isinstance(source, dict):
        raise ValueError("Source configuration is missing.")

    db_type = source.get("type", "").lower()

    if db_type not in SUPPORTED_DATABASES:
        raise ValueError(
            f"Unsupported source database: {db_type}"
        )

    database = source.get("database")

    if not database:
        raise ValueError(
            "Source database name or path is required."
        )

    table_name = (
        source.get("collection")
        or source.get("table")
        if db_type == "mongodb"
        else source.get("table")
    )

    if not is_valid_identifier(table_name):
        raise ValueError(
            "Invalid source table or collection name."
        )

    key_field = source.get("key_field")

    if not is_valid_identifier(key_field):
        raise ValueError("Invalid source key field.")

    # Retrieve actual source schema
    schema = get_database_schema(source)

    if db_type == "mongodb":

        columns = list(
            schema.get(table_name, {}).keys()
        )

    else:

        columns = [
            column["name"]
            for column in schema.get(table_name, [])
        ]

    if key_field not in columns:
        raise ValueError(
            f"Key field '{key_field}' does not exist "
            f"in source '{table_name}'."
        )

    # -------------------------------------------------
    # Condition validation
    # -------------------------------------------------
    condition = config.get("condition")

    if not isinstance(condition, dict):
        raise ValueError(
            "Condition configuration is missing."
        )

    condition_field = condition.get("field")

    if not is_valid_identifier(condition_field):
        raise ValueError("Invalid condition field.")

    if condition_field not in columns:
        raise ValueError(
            f"Condition field '{condition_field}' "
            "does not exist in the source."
        )

    allowed_operators = {
        "==", "!=", ">", "<", ">=", "<="
    }

    if condition.get("operator") not in allowed_operators:
        raise ValueError("Invalid condition operator.")

    if "value" not in condition:
        raise ValueError("Condition value is required.")

    true_path = condition.get("true_path")
    false_path = condition.get("false_path")

    if not is_valid_identifier(true_path):
        raise ValueError("Invalid true branch name.")

    if not is_valid_identifier(false_path):
        raise ValueError("Invalid false branch name.")

    if true_path == false_path:
        raise ValueError(
            "True and false branch names must be different."
        )

    # -------------------------------------------------
    # Destination validation
    # -------------------------------------------------
    destinations = config.get("destinations")

    if not isinstance(destinations, dict):
        raise ValueError(
            "Destination configuration is missing."
        )

    required_branches = {
        true_path,
        false_path
    }

    if not required_branches.issubset(destinations.keys()):
        raise ValueError(
            "Both conditional branches must have destinations."
        )

    destination_configs = config.get(
        "destination_configs", {}
    )

    for branch_name in required_branches:

        destination = destinations[branch_name]

        if isinstance(destination, dict):

            destination_type = destination.get(
                "type", ""
            ).lower()

            destination_config = destination

        else:

            destination_type = str(destination).lower()

            # New configuration format
            destination_config = destination_configs.get(
                branch_name,
                config.get(destination_type, {})
            )

        if destination_type not in SUPPORTED_DESTINATIONS:
            raise ValueError(
                f"Unsupported destination: {destination_type}"
            )

        # -------------------------------------------------
        # CSV destination
        # -------------------------------------------------
        if destination_type == "csv":

            csv_path = (
                destination_config.get("path")
                or destination_config.get(branch_name)
            )

            if not csv_path:
                raise ValueError(
                    f"CSV path missing for branch '{branch_name}'."
                )

            continue

        if not destination_config.get("database"):
            raise ValueError(
                f"Destination database missing for '{branch_name}'."
            )

        # -------------------------------------------------
        # MongoDB destination
        # -------------------------------------------------
        if destination_type == "mongodb":

            collection = destination_config.get("collection")

            if not is_valid_identifier(collection):
                raise ValueError(
                    f"Invalid MongoDB collection for '{branch_name}'."
                )

        # -------------------------------------------------
        # Relational database destination
        # -------------------------------------------------
        else:

            table = destination_config.get("table")

            if not is_valid_identifier(table):
                raise ValueError(
                    f"Invalid destination table for '{branch_name}'."
                )

    # -------------------------------------------------
    # Validation complete
    # -------------------------------------------------
    return True
