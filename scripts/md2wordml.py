"""마크다운 조각을 WordprocessingML 문단으로 바꾼다.

보고서 양식(과제보고서_이름_학번_전공.docx)에 본문을 채우려고 만들었다.
양식의 스타일을 그대로 쓴다 — 새 스타일을 만들지 않는다.

    Heading1~4  제목 1~4        ListParagraph  목록 문단
    BodyText    본문            L1             소제목 라벨
    (없음)      기본 문단

스타일 ID 는 styles.xml 에 정의된 **실제 ID** 를 써야 한다. 없는 ID 를 쓰면
문단이 아무 스타일 없이 들어가 제목·목록이 본문처럼 보인다.

다루는 마크다운: 문단 · **굵게** · `코드` · - 목록 · | 표 | · > 인용 · ``` 코드블록 · ### 소제목
그 밖의 문법은 쓰지 않았으므로 지원하지 않는다.
"""
import re

BULLET_NUM_ID = "39"   # 양식 numbering.xml 에 이미 있는 '•' 글머리표
MONO = "D2Coding"      # 코드용 글꼴. 없으면 Word 가 대체 글꼴을 쓴다


def esc(t: str) -> str:
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def runs(text: str) -> str:
    """**굵게** 와 `코드` 를 run 으로 쪼갠다."""
    out = []
    for part in re.split(r"(\*\*[^*]+\*\*|`[^`]+`)", text):
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            out.append(f'<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">{esc(part[2:-2])}</w:t></w:r>')
        elif part.startswith("`") and part.endswith("`"):
            out.append(
                f'<w:r><w:rPr><w:rFonts w:ascii="{MONO}" w:hAnsi="{MONO}" w:eastAsia="{MONO}"/></w:rPr>'
                f'<w:t xml:space="preserve">{esc(part[1:-1])}</w:t></w:r>'
            )
        else:
            out.append(f'<w:r><w:t xml:space="preserve">{esc(part)}</w:t></w:r>')
    return "".join(out)


def para(text: str, style: str | None = None, extra_ppr: str = "") -> str:
    ppr = ""
    if style or extra_ppr:
        ppr = "<w:pPr>" + (f'<w:pStyle w:val="{style}"/>' if style else "") + extra_ppr + "</w:pPr>"
    return f"<w:p>{ppr}{runs(text)}</w:p>"


def bullet(text: str, level: int = 0) -> str:
    npr = f'<w:numPr><w:ilvl w:val="{level}"/><w:numId w:val="{BULLET_NUM_ID}"/></w:numPr>'
    return para(text, "ListParagraph", npr)


def code_block(lines: list[str]) -> str:
    """코드·트리·다이어그램. 한 줄이 한 문단이고 줄 간격을 붙인다."""
    out = []
    for line in lines:
        ppr = (
            '<w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>'
            f'<w:rPr><w:rFonts w:ascii="{MONO}" w:hAnsi="{MONO}" w:eastAsia="{MONO}"/><w:sz w:val="16"/></w:rPr></w:pPr>'
        )
        r = (
            f'<w:r><w:rPr><w:rFonts w:ascii="{MONO}" w:hAnsi="{MONO}" w:eastAsia="{MONO}"/><w:sz w:val="16"/></w:rPr>'
            f'<w:t xml:space="preserve">{esc(line)}</w:t></w:r>'
        )
        out.append(f"<w:p>{ppr}{r}</w:p>")
    return "".join(out)


def table(rows: list[list[str]]) -> str:
    """첫 줄을 머리글로 본다. 폭은 본문 폭(9026 DXA)을 열 수로 나눈다."""
    total = 9026
    ncol = max(len(r) for r in rows)
    w = total // ncol
    grid = "".join(f'<w:gridCol w:w="{w}"/>' for _ in range(ncol))

    def cell(text: str, head: bool) -> str:
        shade = '<w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/>' if head else ""
        body = runs(f"**{text}**" if head and "**" not in text else text)
        return (
            f'<w:tc><w:tcPr><w:tcW w:w="{w}" w:type="dxa"/>{shade}</w:tcPr>'
            f'<w:p><w:pPr><w:spacing w:before="40" w:after="40"/></w:pPr>{body}</w:p></w:tc>'
        )

    body = ""
    for i, row in enumerate(rows):
        cells = row + [""] * (ncol - len(row))
        trpr = "<w:trPr><w:tblHeader/></w:trPr>" if i == 0 else ""
        body += "<w:tr>" + trpr + "".join(cell(c, i == 0) for c in cells) + "</w:tr>"

    borders = (
        "<w:tblBorders>"
        + "".join(
            f'<w:{side} w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>'
            for side in ("top", "left", "bottom", "right", "insideH", "insideV")
        )
        + "</w:tblBorders>"
    )
    return (
        f'<w:tbl><w:tblPr><w:tblW w:w="{total}" w:type="dxa"/>{borders}'
        f'<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>{grid}</w:tblGrid>{body}</w:tbl>'
        # 표 뒤에 빈 문단이 없으면 Word 가 다음 표와 붙여 버린다.
        '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>'
    )


def convert(md: str) -> str:
    """마크다운 조각 → WordML 문자열."""
    lines = md.strip("\n").split("\n")
    out, i = [], 0
    while i < len(lines):
        line = lines[i]
        s = line.strip()

        if not s:
            i += 1
            continue

        # 코드 블록
        if s.startswith("```"):
            i += 1
            block = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                block.append(lines[i])
                i += 1
            i += 1
            out.append(code_block(block))
            continue

        # 표
        if s.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{2,}:?", c) for c in cells):
                    rows.append(cells)
                i += 1
            out.append(table(rows))
            continue

        # 소제목 — ### 는 제목 4 로
        if s.startswith("### "):
            out.append(para(s[4:], "Heading4"))
            i += 1
            continue
        if s.startswith("## "):
            out.append(para(s[3:], "Heading4"))
            i += 1
            continue

        # 인용 — 본문 스타일로 두되 들여쓴다
        if s.startswith("> "):
            buf = []
            while i < len(lines) and lines[i].strip().startswith("> "):
                buf.append(lines[i].strip()[2:])
                i += 1
            out.append(para(" ".join(buf), "BodyText", '<w:ind w:left="400"/>'))
            continue

        # 목록
        m = re.match(r"^(\s*)[-*] (.+)$", line)
        if m:
            level = min(len(m.group(1)) // 2, 2)
            out.append(bullet(m.group(2), level))
            i += 1
            continue

        # 번호 목록 — 양식에 맞는 번호 정의가 없어 글머리표로 떨어뜨린다
        m = re.match(r"^(\s*)\d+\. (.+)$", line)
        if m:
            out.append(bullet(m.group(2), min(len(m.group(1)) // 2, 2)))
            i += 1
            continue

        out.append(para(s))
        i += 1

    return "".join(out)
