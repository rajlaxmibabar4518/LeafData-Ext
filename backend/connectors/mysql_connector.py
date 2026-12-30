from database import get_connection


def get_database_schema():

    connection = get_connection()
    cursor = connection.cursor()

    cursor.execute("SHOW TABLES")
    tables = cursor.fetchall()

    schema = {}

    for table in tables:

        table_name = table[0]

        cursor.execute(f"DESCRIBE `{table_name}`")
        columns = cursor.fetchall()

        schema[table_name] = []

        for column in columns:

            schema[table_name].append({
                "name": column[0],
                "type": column[1],
                "nullable": column[2],
                "key": column[3]
            })

    cursor.close()
    connection.close()

    return schema