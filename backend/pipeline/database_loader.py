
import json
import re

from connectors.database_connector import get_database_connection


SUPPORTED_DATABASES = {
    "mysql", "postgresql", "sqlite", "mariadb", "mongodb"
}


def validate_identifier(value):
    return (
        isinstance(value, str)
        and bool(re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", value))
    )


def infer_sql_type(values, db_type):
    non_null = [value for value in values if value is not None]

    if not non_null:
        return "TEXT"

    if all(isinstance(v, bool) for v in non_null):
        return "BOOLEAN" if db_type != "sqlite" else "INTEGER"

    if all(isinstance(v, int) and not isinstance(v, bool)
           for v in non_null):
        return "INTEGER"

    if all(isinstance(v, (int, float)) and not isinstance(v, bool)
           for v in non_null):
        return "DOUBLE PRECISION" if db_type == "postgresql" else "REAL"

    if all(isinstance(v, (dict, list)) for v in non_null):
        return "JSONB" if db_type == "postgresql" else "TEXT"

    return "TEXT"


def normalize_value(value, db_type):
    if isinstance(value, (dict, list)):
        return json.dumps(value, default=str)

    if isinstance(value, bool) and db_type == "sqlite":
        return int(value)

    return value


def load_to_database(
    data,
    destination_config,
    key_field,
    approved=False
):
    if not data:
        return 0

    db_type = destination_config.get("type", "").lower()

    if db_type not in SUPPORTED_DATABASES:
        raise ValueError(f"Unsupported destination database: {db_type}")

    database = destination_config.get("database")
    table_name = destination_config.get("table")
    collection_name = destination_config.get("collection")
    connection_details = destination_config.get("connection", {})

    connection = get_database_connection(
        db_type,
        database,
        connection_details
    )

    cursor = None

    try:
        # MongoDB
        if db_type == "mongodb":

            if not validate_identifier(collection_name):
                raise ValueError("Invalid MongoDB collection name.")

            collection = connection[collection_name]

            prepared_data = [
                {k: v for k, v in record.items() if k != "_id"}
                for record in data
            ]

            # Check all duplicates before modifying anything.
            duplicates = []

            for record in prepared_data:
                key_value = record.get(key_field)

                if key_value is not None:
                    existing = collection.find_one(
                        {key_field: key_value},
                        {"_id": 1}
                    )

                    if existing:
                        duplicates.append(key_value)

            if duplicates and not approved:
                raise PermissionError(
                    "Existing MongoDB records detected. "
                    "Human approval is required before replacement."
                )

            for record in prepared_data:
                key_value = record.get(key_field)

                if key_value is not None:
                    collection.replace_one(
                        {key_field: key_value},
                        record,
                        upsert=True
                    )
                else:
                    collection.insert_one(record)

            return len(prepared_data)

        # Relational databases
        if not validate_identifier(table_name):
            raise ValueError("Invalid destination table name.")

        if not validate_identifier(key_field):
            raise ValueError("Invalid key field.")

        columns = list(dict.fromkeys(
            column
            for record in data
            for column in record.keys()
        ))

        if not columns or not all(validate_identifier(c) for c in columns):
            raise ValueError("Invalid or missing destination columns.")

        quote = "`" if db_type in ("mysql", "mariadb") else '"'
        placeholder = "?" if db_type == "sqlite" else "%s"

        def q(identifier):
            return f"{quote}{identifier}{quote}"

        cursor = connection.cursor()

        column_definitions = []

        for column in columns:
            values = [record.get(column) for record in data]
            sql_type = infer_sql_type(values, db_type)
            column_definitions.append(f"{q(column)} {sql_type}")

        cursor.execute(
            f"CREATE TABLE IF NOT EXISTS {q(table_name)} "
            f"({', '.join(column_definitions)})"
        )

        # Discover existing columns.
        if db_type == "sqlite":
            cursor.execute(f"PRAGMA table_info({q(table_name)})")
            existing_columns = {row[1] for row in cursor.fetchall()}

        elif db_type in ("mysql", "mariadb"):
            cursor.execute(f"DESCRIBE {q(table_name)}")
            existing_columns = {row[0] for row in cursor.fetchall()}

        else:
            cursor.execute(
                """
                SELECT column_name
                FROM information_schema.columns
                WHERE table_name = %s
                """,
                (table_name,)
            )
            existing_columns = {row[0] for row in cursor.fetchall()}

        # Automatically add missing columns.
        for column, definition in zip(columns, column_definitions):
            if column not in existing_columns:
                cursor.execute(
                    f"ALTER TABLE {q(table_name)} "
                    f"ADD COLUMN {definition}"
                )

        # Check every duplicate before performing inserts or updates.
        duplicates = []

        for record in data:
            key_value = record.get(key_field)

            if key_value is None:
                continue

            cursor.execute(
                f"SELECT 1 FROM {q(table_name)} "
                f"WHERE {q(key_field)} = {placeholder}",
                (key_value,)
            )

            if cursor.fetchone():
                duplicates.append(key_value)

        if duplicates and not approved:
            raise PermissionError(
                "Existing destination records detected. "
                "Human approval is required before replacement."
            )

        # Insert or update records.
        for record in data:
            record_columns = list(record.keys())

            if not all(validate_identifier(c) for c in record_columns):
                raise ValueError("Invalid record column.")

            values = [
                normalize_value(record[column], db_type)
                for column in record_columns
            ]

            key_value = record.get(key_field)

            if key_value is not None and key_value in duplicates:
                update_columns = [
                    column for column in record_columns
                    if column != key_field
                ]

                if update_columns:
                    assignments = ", ".join(
                        f"{q(column)} = {placeholder}"
                        for column in update_columns
                    )

                    update_values = [
                        normalize_value(record[column], db_type)
                        for column in update_columns
                    ]

                    update_values.append(key_value)

                    cursor.execute(
                        f"UPDATE {q(table_name)} "
                        f"SET {assignments} "
                        f"WHERE {q(key_field)} = {placeholder}",
                        tuple(update_values)
                    )

            else:
                insert_columns = ", ".join(
                    q(column) for column in record_columns
                )

                insert_placeholders = ", ".join(
                    [placeholder] * len(record_columns)
                )

                cursor.execute(
                    f"INSERT INTO {q(table_name)} "
                    f"({insert_columns}) "
                    f"VALUES ({insert_placeholders})",
                    tuple(values)
                )

        connection.commit()
        return len(data)

    except Exception:
        if db_type != "mongodb":
            connection.rollback()
        raise

    finally:
        if cursor is not None:
            cursor.close()

        if db_type == "mongodb":
            connection.client.close()
        else:
            connection.close()
