
from services.gemini_service import generate_gemini_response

try:
    prompt = "Explain what a data migration pipeline is in simple words."

    response = generate_gemini_response(prompt)

    print("\n========== GEMINI RESPONSE ==========\n")
    print(response)
    print("\n=====================================")

except Exception as error:
    print("Test failed:", error)
