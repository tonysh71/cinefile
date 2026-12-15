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


# 템플릿 기본 글자가 11pt(sz 22) 다. 우리가 넣는 본문만 10pt 로 줄인다.
# 템플릿에 원래 있던 글(표지·사용자가 쓴 문단)은 건드리지 않는다.
BODY_SZ = 20
TABLE_SZ = 18   # 표는 9pt — 칸이 많아 한 단계 더 줄인다


def runs(text: str, sz: int = BODY_SZ) -> str:
    """**굵게** 와 `코드` 를 run 으로 쪼갠다."""
    size = f'<w:sz w:val="{sz}"/><w:szCs w:val="{sz}"/>' if sz else ""
    out = []
    for part in re.split(r"(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)", text):
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            out.append(f'<w:r><w:rPr><w:b/>{size}</w:rPr><w:t xml:space="preserve">{esc(part[2:-2])}</w:t></w:r>')
        elif part.startswith("*") and part.endswith("*") and len(part) > 2:
            out.append(f'<w:r><w:rPr><w:i/>{size}</w:rPr><w:t xml:space="preserve">{esc(part[1:-1])}</w:t></w:r>')
        elif part.startswith("`") and part.endswith("`"):
            out.append(
                f'<w:r><w:rPr><w:rFonts w:ascii="{MONO}" w:hAnsi="{MONO}" w:eastAsia="{MONO}"/>{size}</w:rPr>'
                f'<w:t xml:space="preserve">{esc(part[1:-1])}</w:t></w:r>'
            )
        else:
            out.append(f'<w:r><w:rPr>{size}</w:rPr><w:t xml:space="preserve">{esc(part)}</w:t></w:r>'
                       if size else f'<w:r><w:t xml:space="preserve">{esc(part)}</w:t></w:r>')
    return "".join(out)


# 템플릿의 docDefaults 가 모든 문단에 after=160(8pt) 을 준다. 문단이 500개면
# 그것만으로 6쪽이 늘어난다. 우리가 만드는 문단은 간격을 직접 지정해 덮어쓴다.
BODY_AFTER = 40   # 2pt
LIST_AFTER = 0


def para(text: str, style: str | None = None, extra_ppr: str = "",
         after: int | None = BODY_AFTER) -> str:
    # w:pPr 의 자식 순서는 스키마가 강제한다: pStyle → numPr → spacing → ind
    import re as _re
    numpr = "".join(_re.findall(r"<w:numPr>.*?</w:numPr>", extra_ppr, _re.S))
    rest = _re.sub(r"<w:numPr>.*?</w:numPr>", "", extra_ppr, flags=_re.S)
    spacing = ""
    if after is not None and "<w:spacing" not in extra_ppr:
        spacing = f'<w:spacing w:after="{after}" w:line="228" w:lineRule="auto"/>'
    inner = (f'<w:pStyle w:val="{style}"/>' if style else "") + numpr + spacing + rest
    ppr = f"<w:pPr>{inner}</w:pPr>" if inner else ""
    return f"<w:p>{ppr}{runs(text)}</w:p>"


def bullet(text: str, level: int = 0) -> str:
    npr = f'<w:numPr><w:ilvl w:val="{level}"/><w:numId w:val="{BULLET_NUM_ID}"/></w:numPr>'
    return para(text, "ListParagraph", npr, after=LIST_AFTER)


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
        body = runs(f"**{text}**" if head and "**" not in text else text, sz=TABLE_SZ)
        return (
            f'<w:tc><w:tcPr><w:tcW w:w="{w}" w:type="dxa"/>{shade}</w:tcPr>'
            f'<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>{body}</w:p></w:tc>'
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
        # 다만 기본 글자 크기면 한 줄을 통째로 먹으므로 4pt 로 줄인다.
        '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/>'
        '<w:rPr><w:sz w:val="8"/></w:rPr></w:pPr></w:p>'
    )


# 줄이 새 블록을 시작하지 않으면 앞 문단에 이어지는 줄이다.
_BLOCK_START = re.compile(r"^(\s*)(?:[-*] |\d+\. |#{1,6} |> |\||```)")


def is_continuation(line: str) -> bool:
    return bool(line.strip()) and not _BLOCK_START.match(line)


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

        # 목록 (글머리표 · 번호 모두 글머리표로)
        m = re.match(r"^(\s*)(?:[-*]|\d+\.) (.+)$", line)
        if m:
            level = min(len(m.group(1)) // 2, 2)
            buf = [m.group(2)]
            i += 1
            # 다음 줄이 이어지는 줄이면 같은 항목으로 붙인다
            while i < len(lines) and is_continuation(lines[i]):
                buf.append(lines[i].strip())
                i += 1
            out.append(bullet(" ".join(buf), level))
            continue

        # 본문 — 빈 줄이 나올 때까지 한 문단으로 잇는다.
        # md 원본은 읽기 좋게 줄을 접어 두었을 뿐이고, 줄바꿈이 문단 구분은 아니다.
        buf = [s]
        i += 1
        while i < len(lines) and is_continuation(lines[i]):
            buf.append(lines[i].strip())
            i += 1
        out.append(para(" ".join(buf)))

    return "".join(out)
