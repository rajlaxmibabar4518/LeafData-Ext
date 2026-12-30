import re


def check_rule(record, rule):

    field = rule.get("field")
    rule_type = rule.get("rule")
    value = record.get(field)

    if rule_type == "required":
        return value is not None and str(value).strip() != ""

    if value is None:
        return False

    if rule_type == "greater_than":
        return value > rule.get("value")

    if rule_type == "greater_than_or_equal":
        return value >= rule.get("value")

    if rule_type == "less_than":
        return value < rule.get("value")

    if rule_type == "less_than_or_equal":
        return value <= rule.get("value")

    if rule_type == "email":
        pattern = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
        return bool(re.match(pattern, str(value)))

    return True


def validate_data(data, validation_rules=None):

    if validation_rules is None:
        validation_rules = []

    valid_data = []
    invalid_data = []

    for record in data:

        errors = []

        for rule in validation_rules:

            if not check_rule(record, rule):

                field = rule.get("field")
                rule_type = rule.get("rule")

                errors.append(
                    f"Validation failed: {field} ({rule_type})"
                )

        if errors:

            invalid_record = record.copy()
            invalid_record["errors"] = errors

            invalid_data.append(invalid_record)

        else:

            valid_data.append(record)

    return valid_data, invalid_data