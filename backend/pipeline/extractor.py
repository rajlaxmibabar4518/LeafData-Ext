
import re

from connectors.database_connector import get_database_connection


IDENTIFIER_PATTERN = r"^[A-Za-z_][A-Za-z0-9_]*$"


def is_valid_identifier(value):
    return (
        isinstance(value, str)
        and bool(re.fullmatch(IDENTIFIER_PATTERN, value))
    )


def extract_data(source_config):

    if not isinstance(source_config, dict):
        raise ValueError("Source configuration must be a dictionary.")

    db_type = source_config.get("type", "").lower()
    database = source_config.get("database")
    table_name = source_config.get("table")
    collection_name = source_config.get("collection")

    if db_type not in [
        "mysql", "postgresql", "sqlite", "mariadb", "mongodb"
    ]:
        raise ValueError(f"Unsupported source database: {db_type}")

    if db_type == "mongodb":
        if not is_valid_identifier(collection_name):
            raise ValueError("Invalid MongoDB collection name.")

    elif not is_valid_identifier(table_name):
        raise ValueError("Invalid table name.")

    connection = None
    cursor = None

    try:

        connection = get_database_connection(
            db_type,
            database,
            source_config.get("connection")
        )

        # MongoDB extraction
        if db_type == "mongodb":

            collection = connection[collection_name]

            return list(collection.find({}, {"_id": 0}))

        # Relational database extraction
        if db_type in ["mysql", "mariadb"]:
            query = f"SELECT * FROM `{table_name}`"

        else:
            query = f'SELECT * FROM "{table_name}"'

        if db_type == "sqlite":
            connection.row_factory = None

        cursor = connection.cursor()
        cursor.execute(query)

        columns = [column[0] for column in cursor.description]

        rows = cursor.fetchall()

        data = [
            dict(zip(columns, row))
            for row in rows
        ]

        return data

    finally:

        if cursor is not None:
            cursor.close()

        if connection is not None:

            if db_type == "mongodb":
                connection.client.close()

            else:
                connection.close()
