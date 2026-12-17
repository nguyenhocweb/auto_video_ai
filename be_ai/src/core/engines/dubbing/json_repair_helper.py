import json
import re
from typing import Any, Dict, List


def _repair_brackets_and_truncation(text: str) -> str:
    """Sửa lỗi dư/lệch ngoặc (VD: `}}]`) hoặc chuỗi JSON bị cắt cụt giữa chừng từ LLM nhỏ."""
    s = re.sub(r",\s*([\]}])", r"\1", text.strip())
    out: List[str] = []
    stack: List[str] = []
    in_str = False
    escape = False

    for ch in s:
        if in_str:
            out.append(ch)
            if escape:
                escape = False
            elif ch == "\\":
                escape = True
            elif ch == '"':
                in_str = False
            continue

        if ch == '"':
            in_str = True
            out.append(ch)
        elif ch in "{[":
            stack.append(ch)
            out.append(ch)
        elif ch == "}":
            if stack and stack[-1] == "{":
                stack.pop()
                out.append(ch)
            # Bỏ qua dấu `}` lạc chỗ khi đỉnh stack là `[` (lỗi hay gặp `}}]`)
        elif ch == "]":
            if stack and stack[-1] == "[":
                stack.pop()
                out.append(ch)
        else:
            out.append(ch)

    if in_str:
        if out and out[-1] == "\\":
            out.pop()
        out.append('"')

    # Loại dấu phẩy treo trước khi tự đóng ngoặc
    repaired = re.sub(r",\s*$", "", "".join(out))
    while stack:
        opener = stack.pop()
        repaired += "}" if opener == "{" else "]"
    return re.sub(r",\s*([\]}])", r"\1", repaired)


def _regex_rescue_translations(text: str) -> Any:
    """Cứu các cặp `{\"id\": N, \"vi\": \"...\"}` bằng regex nếu JSON bị lỗi nháy kép bên trong câu."""
    pattern = re.compile(
        r'"id"\s*:\s*(\d+)\s*,\s*"(?:vi|text)"\s*:\s*"(.*?)"\s*(?=\}(?:\s*[,\]}]|\s*$))',
        flags=re.DOTALL,
    )
    items: List[Dict[str, Any]] = []
    for match in pattern.finditer(text):
        line_id = int(match.group(1))
        vi_txt = match.group(2).replace('\\"', '"').strip()
        if vi_txt:
            items.append({"id": line_id, "vi": vi_txt})
    if items:
        return {"translations": items}
    return None


def parse_lenient_json(cleaned: str) -> Any:
    """Parse JSON chịu lỗi cho đầu ra Local LLM (tự sửa ngoặc lệch, cắt cụt, regex rescue)."""
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # Ưu tiên dấu mở xuất hiện trước: `[` trước `{` -> list; `{` trước `[` -> object
    pos_obj, pos_arr = cleaned.find("{"), cleaned.find("[")
    pairs = (("[", "]"), ("{", "}")) if (pos_arr != -1 and (pos_obj == -1 or pos_arr < pos_obj)) else (("{", "}"), ("[", "]"))
    for open_ch, close_ch in pairs:
        start_idx = cleaned.find(open_ch)
        end_idx = cleaned.rfind(close_ch)
        if start_idx != -1 and end_idx > start_idx:
            snippet = cleaned[start_idx : end_idx + 1]
            try:
                return json.loads(snippet)
            except json.JSONDecodeError:
                pass

    # Cắt từ ký tự mở JSON đầu tiên và sửa ngoặc/cắt cụt
    first_brace = min(
        [idx for idx in (cleaned.find("{"), cleaned.find("[")) if idx != -1],
        default=-1,
    )
    candidate = cleaned[first_brace:] if first_brace != -1 else cleaned
    repaired = _repair_brackets_and_truncation(candidate)
    try:
        return json.loads(repaired)
    except json.JSONDecodeError:
        pass

    rescued = _regex_rescue_translations(candidate)
    if rescued is not None:
        return rescued

    raise ValueError(f"Không thể phân tích JSON hợp lệ từ phản hồi Local LLM: {cleaned[:160]}")
