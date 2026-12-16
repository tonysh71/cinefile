"""보고서 양식(docx)에 docs/report/ 의 본문과 그림을 채워 넣는다.

양식의 제목 스타일·목차 필드·표지를 그대로 두고 **내용만** 넣는다.
docx-js 는 기존 파일을 열지 못하므로 압축을 풀어 word/document.xml 을 고친다.

    python3 scripts/fill-report-docx.py <양식.docx> <결과.docx>

채울 자리는 아래 PLAN 이 정한다. 각 항목은
    (제목 텍스트, 지울 자리표시자 수, 넣을 블록들)
이고 블록은 ("md", 마크다운) 또는 ("img", 그림경로, 폭인치) 다.
"""
import re, io, os, sys, shutil, zipfile, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import md2wordml as M

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPORT = os.path.join(ROOT, "docs", "report")
IMG = os.path.join(REPORT, "images")


def md(name: str, start: str | None = None, end: str | None = None) -> tuple:
    """docs/report/<name>.md 를 읽는다. start~end 사이의 절만 잘라낼 수도 있다."""
    text = io.open(os.path.join(REPORT, name + ".md"), encoding="utf-8").read()
    # 파일 맨 위의 제목(# ...)과 안내용 인용(> **초안입니다** ...)은 뺀다
    text = re.sub(r"\A# [^\n]*\n", "", text)
    text = re.sub(r"\A(> [^\n]*\n)+", "", text, flags=re.M)
    if start:
        i = text.find(start)
        if i < 0:
            raise SystemExit(f"{name}: '{start}' 를 못 찾음")
        text = text[i + len(start):]
    if end:
        j = text.find(end)
        if j >= 0:
            text = text[:j]
    # 끝 표식을 잘못 잡으면(예: "---" 가 표 구분선 |---| 에 걸림) 조각이 통째로
    # 사라지는데 오류 없이 넘어간다. 너무 짧으면 눈에 띄게 알린다.
    if start and len(text.strip()) < 120:
        print(f"  ! 조각이 너무 짧다 ({len(text.strip())}자): {name} / {start[:40]!r} → {end!r}")
    return ("md", text)


def img(filename: str, width_in: float = 6.2) -> tuple:
    return ("img", os.path.join(IMG, filename), width_in)


# ── 어느 제목 밑에 무엇을 넣을까 ────────────────────────────────
# (제목 텍스트, 그 뒤에서 지울 자리표시자 문단 수, 블록들)
PLAN = [
    ("제목", 0, [md("1_과제개요", "## 1.1 제목", "## 1.2")]),
    ("요구사항 간략본", 0, [md("1_과제개요", "## 1.2 요구사항 간략본", "## 1.3")]),
    ("코드 github URL:", 0, [md("1_과제개요", "## 1.3 과제 완료정보", None)]),
    ("요구사항 (과제2)", 1, [md("2-1_요구사항")]),
    ("사용자 인터페이스(UI) (과제3)", 0, [md("2-2_UI", None, "## 2.2.1")]),
    ("Information Architecture(IA)", 0,
     [img("2-2-1_IA.png", 4.4), md("2-2_UI", "## 2.2.1 Information Architecture (IA)", "## 2.2.2")]),
    ("대표 기능에 대한 Userflow", 0,
     [img("2-2-2_Userflow.png", 1.8), md("2-2_UI", "## 2.2.2 대표 기능 Userflow", "## 2.2.3")]),
    ("대표 화면의 Wireframe", 0,
     [img("2-2-3_와이어프레임_관람기록.png", 1.7), img("2-2-3_와이어프레임_다이어리.png", 1.7),
      md("2-2_UI", "## 2.2.3 대표 화면 Wireframe", "## 2.2.4")]),
    ("디자인 컨셉을 보여주는 대표 Mock-up", 0,
     [img("2-2-4_목업_관람기록.png", 1.8),
      md("2-2_UI", "## 2.2.4 디자인 컨셉 Mockup", "## 설계와 구현의 거리"),
      md("2-2_UI", "## 설계와 구현의 거리", "## 구현 화면"),
      md("2-2_UI", "## 구현 화면", None),
      img("구현화면1.png", 5.1), img("구현화면2.png", 5.1)]),
    ("도메인 모델 (과제4)", 1,
     [img("2-3_도메인모델.png", 4.2), md("2-3_도메인모델")]),
    ("다이어그램", 0, [img("2-4-1_모듈뷰.png", 4.6)]),
    ("모듈 설명", 1, [md("2-4-1_모듈뷰_설명")]),
    ("할당뷰 – 코드 폴더구조", 1, [md("2-4-2_할당뷰_코드폴더구조")]),
    ("할당뷰 – 운영환경", 2,
     [img("2-4-3_운영환경.png", 4.6), md("2-4-3_할당뷰_운영환경")]),
    ("배포/운영 - CI/CD 파이프라인", 2,
     [img("2-5_CICD.png", 4.8), md("2-5_CICD", "## 흐름", "## 회귀 테스트"),
      md("2-5_CICD", "## 회귀 테스트 — 종류", None)]),
    ("(본인의) AI기반 개발 환경을 설명하시오.", 1,
     [md("3_AI활용", "## 3.1 AI 기반 개발 환경", "## 3.2")]),
    ("프로젝트 개발 과정에서 AI를 적용한 대상과 구체적인 활용 방법을 설명하고, 개발 경험을 통해 습득한 본인의 AI 활용 노하우를 기술하시오.", 0,
     [md("3_AI활용", "## 3.2 AI를 적용한 대상과 활용 방법, 습득한 노하우", "## 3.3")]),
    ("프로젝트 개발과정에서 AI로 생성된 코드를 어떻게 테스트하고 검증하였는지 설명하시오.", 0,
     [md("3_AI활용", "## 3.3 AI로 생성된 코드를 어떻게 테스트·검증했는가", "## 3.4")]),
    ("효율적인 점", 2, [md("3_AI활용", "### 효율적인 점", "### 사용 시 주의해야 할 점")]),
    ("사용시 주의사항", 2, [md("3_AI활용", "### 사용 시 주의해야 할 점", "## 3.5")]),
    ("소프트웨어의 개발 및 유지보수 방식", 1,
     [md("3_AI활용", "### ① 소프트웨어의 개발 및 유지보수 방식", "### ②")]),
    ("소프트웨어 개발자의 역할과 요구 역량", 1,
     [md("3_AI활용", "### ② 소프트웨어 개발자의 역할과 요구 역량", None)]),
    ("프로젝트를 통해 새로 안 것은 써보지 못한 것들이다. 그리고 그것을 인공지능을 통해서 하다보니 내가 확인하지 못한 부분과 썼기에 너무 편했다는 점이 공존한다는 것이다. 이해가 깊어진 개념은 그 전에 서비스는 아니지만 시뮬레이터를 만들어 본 경험이 있다. 그러나, 그때는 이렇게 요구사항, 다이어그램, 모듈뷰 등을 미리 설계하다 보니 나의 계획과 구성대로 흘러가는 틀은 잡으면서 프로젝트를 진행할 수 있었다. 다만, 그럼에도 불구하고 end2end로 진행하면서 구상했던 틀과 인터페이스가 예측과 달라 그것이 인공지능을 통해서 새로 바꾸고 수정되면서 어려움을 느꼈다.", 0,
     [md("4_회고_재료", "## 4.1 새롭게 알게 되었거나 이해가 깊어진 개념 + 적용 사례", "## 4.2")]),
    ("프로젝트 수행 과정에서 겪은 어려움과 이를 해결한 방법을 구체적인 사례를 통해 설명하시오.", 0,
     [md("4_회고_재료", "## 4.2 겪은 어려움과 해결 방법", "## 4.3")]),
    ("아쉬웠던 점:", 1, [md("4_회고_재료", "### 아쉬웠던 점", "### 개선할 점")]),
    ("개선할 점", 1, [md("4_회고_재료", "### 개선할 점", "### 추가하고 싶은")]),
    ("추가하고 싶은 기능 또는 새롭게 진행해 보고 싶은 개발 프로젝트…", 0,
     [md("4_회고_재료", "### 추가하고 싶은 기능", None)]),
]

# 본문 라벨 줄에 채울 값
LABELS = {
    "서비스 URL:": "https://cinefile-sepia.vercel.app",
    "코드 github URL:": "https://github.com/tonysh71/cinefile",
}

# 표지에 채울 값
COVER = {
    "과제명": "CinéFile — 영화 관람 기록 서비스",
    "학과": "글로벌미디어학부",
    "학번": "20223015",
    "이름": "신용화",
    "제출일": "2026-12-15",
}

EMU_PER_INCH = 914400


def png_size(path: str) -> tuple[int, int]:
    with open(path, "rb") as f:
        head = f.read(24)
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        raise SystemExit(f"{path}: PNG 가 아니다")
    return struct.unpack(">II", head[16:24])


def main(src: str, dst: str) -> None:
    work = "/tmp/docx/fill"
    shutil.rmtree(work, ignore_errors=True)
    os.makedirs(work)
    with zipfile.ZipFile(src) as z:
        z.extractall(work)

    doc_path = os.path.join(work, "word", "document.xml")
    doc = io.open(doc_path, encoding="utf-8").read()

    # ── 그림 등록 ───────────────────────────────────────────────
    media_dir = os.path.join(work, "word", "media")
    os.makedirs(media_dir, exist_ok=True)
    rels_path = os.path.join(work, "word", "_rels", "document.xml.rels")
    rels = io.open(rels_path, encoding="utf-8").read()
    next_rid = max([int(m) for m in re.findall(r'Id="rId(\d+)"', rels)] or [0]) + 1
    added_rels, img_rid = [], {}

    def register(path: str) -> str:
        nonlocal next_rid
        if path in img_rid:
            return img_rid[path]
        # OPC 파트 이름은 ASCII 로 둔다. 한글 파일명을 그대로 쓰면 Word 가
        # Target 을 찾지 못해 그림이 통째로 안 보인다 (2026-12-15 에 당함).
        name = f"image{len(img_rid) + 1}{os.path.splitext(path)[1].lower()}"
        shutil.copy(path, os.path.join(media_dir, name))
        rid = f"rId{next_rid}"; next_rid += 1
        added_rels.append(
            f'<Relationship Id="{rid}" Type="http://schemas.openxmlformats.org/'
            f'officeDocument/2006/relationships/image" Target="media/{name}"/>'
        )
        img_rid[path] = rid
        return rid

    def external_rel(url: str) -> str:
        """클릭되는 하이퍼링크용 외부 관계. 그림과 같은 rId 계열을 쓴다."""
        nonlocal next_rid
        rid = f"rId{next_rid}"; next_rid += 1
        added_rels.append(
            f'<Relationship Id="{rid}" Type="http://schemas.openxmlformats.org/'
            f'officeDocument/2006/relationships/hyperlink" Target="{url}" '
            f'TargetMode="External"/>'
        )
        return rid

    def drawing(path: str, width_in: float, idx: int) -> str:
        rid = register(path)
        w, h = png_size(path)
        cx = int(width_in * EMU_PER_INCH)
        cy = int(cx * h / w)
        name = os.path.basename(path)
        return (
            # pPr 안의 차례는 스키마가 정한다 — spacing 이 jc 보다 먼저 와야 한다.
            '<w:p><w:pPr><w:spacing w:before="40" w:after="40"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing>'
            f'<wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="{cx}" cy="{cy}"/>'
            f'<wp:docPr id="{900+idx}" name="그림 {idx}"/><a:graphic '
            'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData '
            'uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
            '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'
            f'<pic:nvPicPr><pic:cNvPr id="{900+idx}" name="그림 {idx}"/><pic:cNvPicPr/></pic:nvPicPr>'
            f'<pic:blipFill><a:blip r:embed="{rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
            f'<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm>'
            '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>'
            '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
        )

    # ── 문단 단위로 쪼개 제목을 찾아 그 뒤에 끼워 넣는다 ─────────
    paras = re.findall(r"<w:p[ >].*?</w:p>|<w:tbl>.*?</w:tbl>", doc, re.S)

    def text_of(p: str) -> str:
        return re.sub(r"<[^>]+>", "", "".join(re.findall(r"<w:t(?:\s[^>]*)?>(.*?)</w:t>", p, re.S))).strip()

    drop = set()
    insert_after = {}
    img_idx = 0
    for title, n_drop, blocks in PLAN:
        hit = None
        for i, p in enumerate(paras):
            if p.startswith("<w:tbl>"):
                continue
            st = re.search(r'w:pStyle w:val="([^"]+)"', p)
            if st and st.group(1) in ("TOC1", "TOC2", "TOC3"):   # 목차 줄은 건너뛴다
                continue
            if text_of(p) == title:
                hit = i
                break
        if hit is None:
            print(f"  ! 못 찾음: {title[:40]}")
            continue
        # 자리표시자 지우기
        removed = 0
        j = hit + 1
        while removed < n_drop and j < len(paras):
            nxt = re.search(r'w:pStyle w:val="([^"]+)"', paras[j])
            # 제목은 절대 지우지 않는다. 빈 자리표시자 뒤의 다음 절 제목을
            # 자리표시자로 착각해 지운 적이 있다.
            if nxt and nxt.group(1).startswith("Heading"):
                break
            if "<w:br" in paras[j] or "<w:sectPr" in paras[j]:
                break               # 쪽 나누기 너머로는 넘어가지 않는다
            if not paras[j].startswith("<w:tbl>") and text_of(paras[j]):
                drop.add(j); removed += 1
                print(f"    - 지움: {text_of(paras[j])[:50]}")
            j += 1
        chunks = []
        for b in blocks:
            if b[0] == "md":
                chunks.append(M.convert(b[1]))
            else:
                img_idx += 1
                chunks.append(drawing(b[1], b[2], img_idx))
        insert_after[hit] = "".join(chunks)

    # ── 표지 채우기 ─────────────────────────────────────────────
    def fill_cover(tbl: str) -> str:
        def one_row(m):
            row = m.group(0)
            label = text_of(re.split(r"</w:tc>", row)[0])
            value = COVER.get(label)
            if value is None:
                return row
            # 같은 행에서 <w:r> 이 없는 문단이 값 칸이다
            def one_para(pm):
                para = pm.group(0)
                if "<w:r>" in para or "<w:r " in para:
                    return para
                run = f'<w:r><w:rPr><w:rFonts w:hint="eastAsia"/><w:sz w:val="28"/></w:rPr><w:t xml:space="preserve">{M.esc(value)}</w:t></w:r>'
                return para[: -len("</w:p>")] + run + "</w:p>"
            return re.sub(r"<w:p[ >].*?</w:p>", one_para, row, count=0, flags=re.S)
        return re.sub(r"<w:tr[ >].*?</w:tr>", one_row, tbl, flags=re.S)

    # ── 본문의 라벨 줄에 값 채우기 ──────────────────────────────
    # 템플릿에 "서비스 URL:" 같은 라벨만 있고 값 칸이 비어 있다.
    for label, value in LABELS.items():
        for i, p in enumerate(paras):
            if p.startswith("<w:tbl>") or text_of(p) != label:
                continue
            rid = external_rel(value)
            run = (
                f'<w:r><w:rPr><w:sz w:val="20"/></w:rPr>'
                f'<w:t xml:space="preserve"> </w:t></w:r>'
                f'<w:hyperlink r:id="{rid}" w:history="1">'
                f'<w:r><w:rPr><w:rStyle w:val="Hyperlink"/><w:sz w:val="20"/></w:rPr>'
                f'<w:t xml:space="preserve">{M.esc(value)}</w:t></w:r></w:hyperlink>'
            )
            paras[i] = p[: -len("</w:p>")] + run + "</w:p>"
            break

    cover_done = False
    for i, p in enumerate(paras):
        if p.startswith("<w:tbl>") and not cover_done:
            paras[i] = fill_cover(p)
            cover_done = True

    # ── 템플릿에 남은 빈 제목 문단을 뺀다 ───────────────────────
    # 비어 있어도 제목 스타일이면 목차에 빈 줄로 들어간다.
    for i, p in enumerate(paras):
        if p.startswith("<w:tbl>") or text_of(p):
            continue
        st = re.search(r'w:pStyle w:val="(Heading\d)"', p)
        if st:
            drop.add(i)

    # ── 빈 문단이 연달아 있으면 하나만 남긴다 ───────────────────
    # 템플릿의 자리표시자를 지우고 남은 빈 줄이 겹쳐 여백이 커진다.
    prev_empty = False
    for i, p in enumerate(paras):
        if p.startswith("<w:tbl>"):
            prev_empty = False
            continue
        # 쪽 나누기만 든 문단은 글자가 없어도 비어 있는 것이 아니다.
        # 이걸 지워서 표지와 목차가 한 쪽에 겹친 적이 있다.
        empty = (not text_of(p) and "<w:drawing>" not in p
                 and "<w:br" not in p and "<w:sectPr" not in p)
        if empty and prev_empty:
            drop.add(i)
        prev_empty = empty

    # ── 사용자가 본문을 제목 스타일로 쓴 곳을 본문으로 되돌린다 ──
    # 4.1 의 직접 쓴 문단이 Heading4 로 되어 있어 300자짜리 제목이 된다.
    for i, p in enumerate(paras):
        if p.startswith("<w:tbl>"):
            continue
        st = re.search(r'w:pStyle w:val="(Heading\d)"', p)
        if st and len(text_of(p)) > 120:
            paras[i] = p.replace(f'<w:pStyle w:val="{st.group(1)}"/>',
                                 '<w:pStyle w:val="BodyText"/>', 1)

    rebuilt = []
    for i, p in enumerate(paras):
        if i not in drop:
            rebuilt.append(p)
        if i in insert_after:
            rebuilt.append(insert_after[i])

    # 원래 문서에서 문단 영역만 갈아 끼운다 (sectPr 등은 그대로)
    first = doc.index(paras[0])
    last = doc.rindex(paras[-1]) + len(paras[-1])
    doc = doc[:first] + "".join(rebuilt) + doc[last:]

    io.open(doc_path, "w", encoding="utf-8").write(doc)

    # ── 제목 앞뒤 여백 줄이기 ───────────────────────────────────
    # 템플릿 기본값(제목1 앞 14pt 등)이 제목 70여 개에 걸려 쪽수를 먹는다.
    styles_path = os.path.join(work, "word", "styles.xml")
    st = io.open(styles_path, encoding="utf-8").read()
    for sid, before, after in (("Heading1", 120, 40), ("Heading2", 80, 40),
                               ("Heading3", 80, 40), ("Heading4", 80, 40)):
        m = re.search(r'(<w:style [^>]*w:styleId="%s">)(.*?)(</w:style>)' % sid, st, re.S)
        if not m:
            continue
        body = m.group(2)
        new_sp = f'<w:spacing w:before="{before}" w:after="{after}"/>'
        if "<w:spacing" in body:
            body = re.sub(r"<w:spacing[^/]*/>", new_sp, body, count=1)
        elif "<w:pPr>" in body:
            body = body.replace("<w:pPr>", "<w:pPr>" + new_sp, 1)
        else:
            body = body.replace(m.group(1), "", 0) or body
            body = f"<w:pPr>{new_sp}</w:pPr>" + body
        st = st[:m.start()] + m.group(1) + body + m.group(3) + st[m.end():]
    io.open(styles_path, "w", encoding="utf-8").write(st)

    # 관계와 콘텐츠 타입
    rels = rels.replace("</Relationships>", "".join(added_rels) + "</Relationships>")
    io.open(rels_path, "w", encoding="utf-8").write(rels)

    ct_path = os.path.join(work, "[Content_Types].xml")
    ct = io.open(ct_path, encoding="utf-8").read()
    if 'Extension="png"' not in ct:
        ct = ct.replace("<Types ", '<Types ', 1).replace(
            "</Types>", '<Default Extension="png" ContentType="image/png"/></Types>')
        io.open(ct_path, "w", encoding="utf-8").write(ct)

    # 다시 압축 (폴더 항목 없이)
    if os.path.exists(dst):
        os.remove(dst)
    with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as z:
        for base, _, files in os.walk(work):
            for f in files:
                full = os.path.join(base, f)
                z.write(full, os.path.relpath(full, work))

    print(f"  → {dst}  (그림 {len(img_rid)}개, 자리표시자 {len(drop)}개 제거)")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
