"""Click through every Venu screen with mock AI + mock sign-in, on phone and laptop sizes.
Run: node tests/devserver.mjs 8788 &  then  python3 tests/e2e.py
"""
import sys, os
from playwright.sync_api import sync_playwright

BASE = os.environ.get("VENU_URL", "http://localhost:8788")
OUT = os.environ.get("SHOTS", "/tmp/venu-shots")
os.makedirs(OUT, exist_ok=True)
errors = []


def run(page, name):
    page.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
    page.on("console", lambda m: m.type == "error" and "favicon" not in m.text and "fonts" not in m.text and "ERR_FAILED" not in m.text and errors.append(f"{name} console: {m.text}"))
    page.goto(BASE + "/")
    page.wait_for_selector("#mockGo")
    page.fill("#mockEmail", "anjan@example.com")
    page.click("#mockGo")
    page.wait_for_selector("#w-go")
    page.fill("#w-role", "Senior Software Engineer")
    page.fill("#w-work", "ServiceNow upgrades, release deployment, change management")
    page.uncheck("#w-drive")
    page.click("#w-go")
    page.wait_for_selector(".hero")
    page.screenshot(path=f"{OUT}/{name}-today.png", full_page=True)

    def say(text):
        page.fill("#view .speakbox textarea", text)
        page.click("#view .speakbox .send")

    # Buddy chat (corrections at end) -> review
    page.goto(BASE + "/#chat/buddy"); page.wait_for_selector(".msg.venu .who")
    say("I am having a busy week, like, we did the release and I will revert back to client tomorrow")
    page.wait_for_selector(".msg.remember, .msg.venu:nth-of-type(3)", timeout=5000)
    page.wait_for_timeout(300)
    page.click("#end"); page.wait_for_selector(".msg.review")
    page.screenshot(path=f"{OUT}/{name}-buddy-review.png", full_page=True)

    # Role-play with live feedback
    page.goto(BASE + "/#chat/roleplay"); page.wait_for_selector(".msg.venu .who")
    say("I will revert back by evening with the update on the upgrade")
    page.wait_for_selector(".fb")
    page.screenshot(path=f"{OUT}/{name}-roleplay.png", full_page=True)

    # Debate from hub
    page.goto(BASE + "/#talk"); page.wait_for_selector("[data-side]")
    page.click("[data-side=for]"); page.wait_for_selector(".msg.venu .who")
    say("Remote work saves commute time and people focus better at home.")
    page.wait_for_selector(".fb")

    # Ask
    page.goto(BASE + "/#ask"); page.wait_for_selector(".idea")
    page.click(".idea >> nth=0"); page.wait_for_selector(".answer .list")
    page.screenshot(path=f"{OUT}/{name}-ask.png", full_page=True)

    # Flashcards created from mistakes -> review one
    page.goto(BASE + "/#cards"); page.wait_for_selector(".front")
    say("I'll get back to you"); page.wait_for_selector("[data-r='1']")
    page.click("[data-r='1']")
    page.goto(BASE + "/#cards/all"); page.wait_for_selector(".list li")

    # Pronunciation, grammar, read & remember, phrases
    page.goto(BASE + "/#words"); page.wait_for_selector(".word")
    word = page.inner_text(".word")
    say(word); page.wait_for_selector("#res .good")
    page.goto(BASE + "/#grammar"); page.wait_for_selector("#go"); page.click("#go")
    for _ in range(4):
        page.wait_for_selector("#view .speakbox textarea")
        say("We have finished the upgrade testing."); page.wait_for_selector("#n"); page.click("#n")
    page.wait_for_selector("#view .speakbox textarea")
    say("We have finished testing and the client has approved the change."); page.wait_for_selector("#fin")
    page.goto(BASE + "/#recall"); page.wait_for_selector(".para")
    say(page.inner_text(".para")); page.wait_for_selector("#res p")
    page.click("#nextStep"); page.wait_for_selector(".gap")
    page.click("#nextStep"); page.wait_for_selector(".para.blur")
    say("We finished testing the upgrade and two workflows failed so we fix them today and go to production Friday")
    page.wait_for_selector("#res p")
    page.screenshot(path=f"{OUT}/{name}-recall.png", full_page=True)
    page.goto(BASE + "/#phrases"); page.wait_for_selector(".list li")
    page.click("[data-c=bad]")

    # Listen hub + live helper page render
    page.goto(BASE + "/#listen"); page.wait_for_selector(".tile")
    page.goto(BASE + "/#listen/live"); page.wait_for_selector("h1")
    page.goto(BASE + "/#listen/record"); page.wait_for_selector("h1")

    # Daily session: walk all steps
    page.goto(BASE + "/#session"); page.wait_for_selector(".steps.session")
    page.click("#skip")  # flashcards step: skip
    page.wait_for_selector(".msg.venu .who"); say("I had a productive day, we deployed the patch."); page.wait_for_selector(".fb")
    page.click("#end")   # warm-up -> next step
    for _ in range(3):
        page.wait_for_selector("#skipStep"); page.click("#skipStep"); page.wait_for_timeout(300)
    page.wait_for_selector("text=Session complete!", timeout=8000)

    page.goto(BASE + "/#progress"); page.wait_for_selector(".bars")
    page.screenshot(path=f"{OUT}/{name}-progress.png", full_page=True)
    page.goto(BASE + "/#settings"); page.wait_for_selector("#s-save")
    page.fill("#s-fill", "like, what do you say, basically"); page.click("#s-save")
    page.screenshot(path=f"{OUT}/{name}-settings.png", full_page=True)


with sync_playwright() as p:
    b = p.chromium.launch()
    for name, vp in [("phone", {"width": 390, "height": 844}), ("laptop", {"width": 1280, "height": 800})]:
        ctx = b.new_context(viewport=vp)
        page = ctx.new_page()
        page.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        page.route("**/accounts.google.com/**", lambda r: r.abort())
        try:
            run(page, name)
            print(name, "OK")
        except Exception as e:
            page.screenshot(path=f"{OUT}/{name}-FAIL.png", full_page=True)
            print(name, "FAILED:", e)
            errors.append(f"{name}: {e}")
        ctx.close()
    b.close()

print("ERRORS:", errors if errors else "none")
sys.exit(1 if errors else 0)
