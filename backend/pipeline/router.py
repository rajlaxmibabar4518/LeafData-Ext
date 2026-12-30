def evaluate_condition(record, condition):

    field = condition.get("field")
    operator = condition.get("operator")
    expected_value = condition.get("value")

    actual_value = record.get(field)

    if actual_value is None:
        return False

    if operator == ">":
        return actual_value > expected_value

    elif operator == ">=":
        return actual_value >= expected_value

    elif operator == "<":
        return actual_value < expected_value

    elif operator == "<=":
        return actual_value <= expected_value

    elif operator == "==":
        return actual_value == expected_value

    elif operator == "!=":
        return actual_value != expected_value

    elif operator == "contains":
        return str(expected_value).lower() in str(actual_value).lower()

    return False


def route_data(data, condition):

    true_path = condition.get("true_path")
    false_path = condition.get("false_path")

    true_data = []
    false_data = []

    for record in data:

        if evaluate_condition(record, condition):

            true_data.append(record)

        else:

            false_data.append(record)

    return {
        true_path: true_data,
        false_path: false_data
    }