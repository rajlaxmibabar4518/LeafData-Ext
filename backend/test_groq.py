
from services.groq_service import generate_groq_response

try:
    prompt = "Explain a data migration pipeline in simple words."

    response = generate_groq_response(prompt)

    print("\n========== GROQ RESPONSE ==========\n")
    print(response)
    print("\n===================================")

except Exception as error:
    print("Test failed:", error)
