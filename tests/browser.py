from playwright.sync_api import sync_playwright
import sys
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg=b.new_page(viewport={"width":1280,"height":900})
    pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("file:///home/claude/precifica3d/site/index.html")
    print("custo:", pg.inner_text("#custoTotal"))
    print(pg.inner_text("#canaisTabela"))
    pg.fill("input[name=precoAtual]","35"); pg.wait_for_timeout(200)
    print(pg.inner_text("#atualTabela"))
    pg.fill("input[name=margemPct]","20"); pg.wait_for_timeout(200)
    print("m20:", pg.inner_text("#canaisTabela").splitlines()[1])
    pg.screenshot(path="tests/index.png", full_page=True)
    pg.goto("file:///home/claude/precifica3d/site/filamento.html")
    print("fil:", pg.inner_text("#res"), "|", pg.inner_text("#rende"))
    pg.screenshot(path="tests/fil.png")
    for page in ["guia-precificacao.html","sobre.html","privacidade.html"]:
        pg.goto("file:///home/claude/precifica3d/site/"+page)
    pg.set_viewport_size({"width":390,"height":844})
    pg.goto("file:///home/claude/precifica3d/site/index.html"); pg.screenshot(path="tests/mobile.png")
    b.close()
print("ERROS:", errs)
