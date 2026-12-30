def transform_data(data, transformations=None):

    if transformations is None:
        transformations = []

    transformed_data = []

    for original_record in data:

        record = original_record.copy()

        for transformation in transformations:

            field = transformation.get("field")
            operation = transformation.get("operation")

            if field not in record:
                continue

            value = record[field]

            if value is None:
                continue

            if operation == "trim":
                record[field] = str(value).strip()

            elif operation == "lowercase":
                record[field] = str(value).lower()

            elif operation == "uppercase":
                record[field] = str(value).upper()

            elif operation == "title":
                record[field] = str(value).title()

        transformed_data.append(record)

    return transformed_data