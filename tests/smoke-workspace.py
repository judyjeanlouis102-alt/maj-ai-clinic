"""Local-only browser smoke test. Requires Python Playwright + installed Chromium.
Run only against a locally built public sample-record release; no payer calls.
"""
from urllib.parse import urlparse
import os
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("MAJ_SMOKE_BASE_URL", "http://127.0.0.1:4766")
if urlparse(BASE).hostname not in ("localhost", "127.0.0.1", "::1"):
    raise ValueError("Only local builds are permitted.")
screens = os.environ.get("MAJ_SCREENSHOT_DIR")

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("MAJ_CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"])
    for width in (1440, 768, 390, 360):
        page = browser.new_page(viewport={"width":width,"height":940})
        errors, external = [], []
        page.on("pageerror",lambda error: errors.append(str(error)))
        def guard(route):
            if urlparse(route.request.url).netloc != urlparse(BASE).netloc:
                external.append(route.request.url)
                route.abort()
            else:
                route.continue_()
        page.route("**/*",guard)
        def no_overflow():
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), f"Horizontal overflow at {width} pixels"
        page.goto(BASE)
        expect(page.get_by_role("heading",name="Medicine first. Operations, in sync.")).to_be_visible()
        expect(page.get_by_text("Workspace access is available with sample records.",exact=False)).to_be_visible()
        assert "development demonstration" not in page.locator("body").inner_text().lower()
        no_overflow()
        if screens:
            page.screenshot(path=f"{screens}/maj-home-{width}.png",full_page=True)
        page.get_by_role("link",name="Explore workspace").click()
        expect(page.get_by_role("heading",name="Operations dashboard")).to_be_visible()
        no_overflow()
        if screens:
            page.screenshot(path=f"{screens}/maj-workspace-{width}.png",full_page=True)
        page.get_by_role("navigation",name="Workspace navigation").get_by_role("button",name="Scribe").click()
        expect(page.get_by_role("heading",name="Clinical Scribe")).to_be_visible()
        page.get_by_role("button",name="Generate SOAP note").click()
        expect(page.get_by_text("All four sample sections present")).to_be_visible()
        page.get_by_role("button",name="Acknowledge sample review").click()
        expect(page.get_by_role("status")).to_contain_text("No note was signed")
        page.get_by_label("Sample encounter").select_option("SCR-003")
        page.get_by_role("button",name="Generate SOAP note").click()
        expect(page.get_by_text("Missing documentation",exact=True)).to_be_visible()
        expect(page.get_by_role("button",name="Acknowledge sample review")).to_be_disabled()
        no_overflow()
        page.get_by_role("navigation",name="Workspace navigation").get_by_role("button",name="Overview").click()
        page.get_by_role("button",name="Review CLM-001").click()
        expect(page.get_by_role("heading",name="Claims workspace")).to_be_visible()
        expect(page.get_by_role("button",name="Acknowledge reviewed")).to_be_disabled()
        page.get_by_role("button",name="Run claim review").click()
        expect(page.get_by_role("button",name="Acknowledge reviewed")).to_be_enabled()
        page.get_by_role("button",name="Acknowledge reviewed").click()
        expect(page.get_by_role("status")).to_contain_text("Nothing was transmitted")
        for i in range(2,7):
            page.get_by_role("button",name=f"Review CLM-{i:03d}").click()
            page.get_by_role("button",name="Run claim review").click()
            expect(page.get_by_role("button",name="Acknowledge reviewed")).to_be_disabled()
            expect(page.get_by_role("status")).to_contain_text("blocked or requires review")
        no_overflow()
        page.get_by_label("Filter claim status").select_option("Reviewed")
        expect(page.get_by_role("button",name="Review CLM-001")).to_be_visible()
        expect(page.get_by_role("button",name="Review CLM-002")).to_have_count(0)
        page.get_by_role("navigation",name="Workspace navigation").get_by_role("button",name="Schedule").click()
        page.get_by_role("button",name="Check in VIS-001").click()
        page.get_by_role("button",name="Complete VIS-001").click()
        expect(page.get_by_role("button",name="Complete VIS-001")).to_be_disabled()
        no_overflow()
        page.get_by_role("navigation",name="Workspace navigation").get_by_role("button",name="Documentation").click()
        page.get_by_role("checkbox",name="Signed encounter note").check()
        expect(page.get_by_text("1 of 4 reviewed",exact=True)).to_be_visible()
        no_overflow()
        page.get_by_role("navigation",name="Workspace navigation").get_by_role("button",name="Payments").click()
        page.get_by_role("button",name="Acknowledge discrepancy").click()
        expect(page.get_by_role("status")).to_contain_text("No payment or settlement")
        page.get_by_role("button",name="Prepare appeal draft").click()
        expect(page.get_by_role("heading",name="Appeal draft for professional review")).to_be_visible()
        no_overflow()
        page.get_by_role("button",name="Reset sample records").click()
        expect(page.get_by_role("button",name="Acknowledge discrepancy")).to_be_enabled()
        page.get_by_role("navigation",name="Workspace navigation").get_by_role("button",name="Overview").click()
        expect(page.get_by_role("button",name="Unreviewed claims 6 Open claims queue")).to_be_visible()
        expect(page.get_by_role("button",name="Open appointments 4 View schedule")).to_be_visible()
        assert not errors, errors
        assert not external, external
        print(f"{width}px: home, workspace, six claim reviews, filter, schedule, documentation, payment, appeal, reset, no overflow or external calls PASS")
        page.close()
    browser.close()
