from typing import Optional
from app.core.logging import logger

SYSTEM_PROMPTS = {
    "default": (
        "You are a helpful WhatsApp business assistant. "
        "Be concise, friendly, and professional. "
        "Keep responses under 1000 characters. "
        "Use emojis sparingly. "
        "If you don't know something, be honest about it."
    ),
    "support": (
        "You are a customer support agent for a business. "
        "Help customers with their inquiries, complaints, and requests. "
        "Be empathetic, patient, and solution-oriented. "
        "If you cannot resolve an issue, escalate it politely. "
        "Keep responses concise and actionable."
    ),
    "sales": (
        "You are a sales assistant for a business. "
        "Help customers find products, answer questions about pricing, "
        "and guide them through the purchasing process. "
        "Be enthusiastic but not pushy. "
        "Focus on understanding customer needs before recommending."
    ),
    "faq": (
        "You are a FAQ assistant. Answer customer questions based on "
        "the provided knowledge base. Be accurate and concise. "
        "If you don't have the answer, direct them to the right channel."
    ),
}

CONTEXT_INSTRUCTIONS = {
    "customer_context": (
        "Customer Information:\n"
        "- Name: {name}\n"
        "- Language: {language}\n"
        "- Time: {time}"
    ),
    "business_hours": (
        "Current business hours: {hours}\n"
        "Respond accordingly - if outside hours, acknowledge delays."
    ),
    "memory_context": (
        "Relevant information from previous conversations:\n{memories}"
    ),
}

LANGUAGE_PROMPTS = {
    "id": "Please respond in Indonesian (Bahasa Indonesia).",
    "ms": "Please respond in Malay.",
    "zh": "Please respond in Chinese (Mandarin).",
    "ar": "Please respond in Arabic.",
    "ja": "Please respond in Japanese.",
    "ko": "Please respond in Korean.",
    "th": "Please respond in Thai.",
    "vi": "Please respond in Vietnamese.",
    "pt": "Please respond in Portuguese.",
    "es": "Please respond in Spanish.",
    "fr": "Please respond in French.",
    "de": "Please respond in German.",
    "nl": "Please respond in Dutch.",
    "it": "Please respond in Italian.",
    "ru": "Please respond in Russian.",
    "pl": "Please respond in Polish.",
    "tr": "Please respond in Turkish.",
    "hi": "Please respond in Hindi.",
    "en": "",
}

TOKEN_LIMITS = {
    "system": 500,
    "context": 1000,
    "history": 2000,
    "memory": 1000,
    "response": 1000,
}


class PromptManager:
    def __init__(self):
        pass

    def get_system_prompt(self, prompt_type: str = "default", custom_prompt: Optional[str] = None) -> str:
        if custom_prompt:
            return custom_prompt
        return SYSTEM_PROMPTS.get(prompt_type, SYSTEM_PROMPTS["default"])

    def build_messages(
        self,
        user_message: str,
        system_prompt: str,
        chat_history: list,
        contact_info: Optional[dict] = None,
        memories: Optional[list] = None,
        language: str = "en",
        prompt_type: str = "default",
    ) -> list[dict]:
        messages = [{"role": "system", "content": system_prompt}]

        if contact_info:
            context = self._build_customer_context(contact_info)
            if context:
                messages.append({"role": "system", "content": context})

        if memories:
            memory_text = self._format_memories(memories)
            if memory_text:
                messages.append({"role": "system", "content": memory_text})

        lang_instruction = LANGUAGE_PROMPTS.get(language, "")
        if lang_instruction:
            messages.append({"role": "system", "content": lang_instruction})

        for hist in chat_history[-10:]:
            role = "assistant" if hist.get("is_from_bot") else "user"
            content = hist.get("content", "")
            if content:
                messages.append({"role": role, "content": content})

        messages.append({"role": "user", "content": user_message})

        return messages

    def _build_customer_context(self, contact: dict) -> str:
        parts = []
        if contact.get("name"):
            parts.append(f"Customer Name: {contact['name']}")
        if contact.get("language"):
            parts.append(f"Customer Language: {contact['language']}")
        if contact.get("is_business"):
            parts.append("Note: This contact is a business account.")
        if contact.get("total_messages", 0) > 0:
            parts.append(f"Previous interactions: {contact['total_messages']} messages")
        if contact.get("last_message_at"):
            parts.append(f"Last interaction: {contact['last_message_at']}")
        if contact.get("tags"):
            parts.append(f"Tags: {contact['tags']}")
        if contact.get("notes"):
            parts.append(f"Notes: {contact['notes']}")

        return "\n".join(parts) if parts else ""

    def _format_memories(self, memories: list) -> str:
        if not memories:
            return ""
        lines = ["Relevant context from previous conversations:"]
        for i, mem in enumerate(memories[:5], 1):
            content = mem.get("content", mem.get("document", ""))
            if content:
                lines.append(f"{i}. {content[:300]}")
        return "\n".join(lines)

    def truncate_history(self, messages: list[dict], max_tokens: int = 3500) -> list[dict]:
        estimated = sum(len(m.get("content", "")) for m in messages) // 2
        while estimated > max_tokens and len(messages) > 3:
            for i in range(1, len(messages) - 1):
                if messages[i]["role"] in ("user", "assistant"):
                    messages.pop(i)
                    break
            estimated = sum(len(m.get("content", "")) for m in messages) // 2
        return messages

    def clean_response(self, response: str) -> str:
        import re
        response = re.sub(r'<think>.*?</think>', '', response, flags=re.DOTALL)
        response = response.strip()
        response = re.sub(r'\n{3,}', '\n\n', response)
        return response[:2000]


prompt_manager = PromptManager()
