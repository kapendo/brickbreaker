# Playwright snippet (body for browser_automation): stackable revive flow on level 1
page.on("console", lambda msg: print(f"CONSOLE: {msg.text}") if msg.type == "error" else None)
await page.set_viewport_size({"width": 375, "height": 667})
base = "https://brickbreak-arena--4d5tyhq8.preview.emergentagent.com"

async def ball_x():
    return await page.evaluate("""() => {
        const b = document.querySelector('[data-testid="game-board"]');
        if (!b) return null;
        const r0 = b.getBoundingClientRect();
        for (const d of b.querySelectorAll('div')) {
            const r = d.getBoundingClientRect();
            if (Math.round(r.width) === 14 && Math.round(r.height) === 14) return [r.x + 7 - r0.x, r0.width];
        }
        return null;
    }""")

async def lose_until_modal(max_s=90):
    box = await page.locator('[data-testid="game-board"]').bounding_box()
    y = box["y"] + box["height"] - 30
    await page.mouse.move(box["x"] + box["width"] / 2, y)
    await page.mouse.down()
    t = 0
    while t < max_s * 10:
        if await page.locator('[data-testid="result-modal"]').count() > 0:
            await page.mouse.up()
            return True
        bx = await ball_x()
        if bx:
            x, w = bx
            target = box["x"] + (20 if x > w / 2 else box["width"] - 20)
            await page.mouse.move(target, y)
        await page.wait_for_timeout(100)
        t += 1
    await page.mouse.up()
    return False

async def watch_video(btn):
    await page.click(f'[data-testid="{btn}"]', force=True)
    await page.wait_for_selector('[data-testid="rewarded-demo-countdown"]', timeout=5000)
    await page.wait_for_selector('[data-testid="rewarded-continue-button"]', timeout=25000)

try:
    await page.goto(base, wait_until="networkidle")
    await page.evaluate("localStorage.clear()")
    await page.goto(base + "/game?level=1", wait_until="networkidle")
    await page.wait_for_selector('[data-testid="game-board"]', timeout=10000)
    print("hud-lives start:", await page.inner_text('[data-testid="hud-lives"]'))
    ok = await lose_until_modal()
    print("game over reached:", ok, await page.inner_text('[data-testid="result-title"]'))
    print("revive btn count:", await page.locator('[data-testid="revive-video-button"]').count())
    await page.click('[data-testid="revive-video-button"]', force=True)
    await page.wait_for_selector('[data-testid="rewarded-gate-screen"]', timeout=5000)
    print("gate text:", (await page.inner_text('[data-testid="rewarded-gate-screen"]')).replace("\n", " | "))
    await watch_video("watch-rewarded-ad-button")
    print("after 1st:", (await page.inner_text('[data-testid="rewarded-gate-screen"]')).replace("\n", " | "))
    await page.screenshot(path=".screenshots/earned1.png", quality=40, full_page=False)
    await watch_video("watch-another-video-button")
    print("continue label after 2nd:", await page.inner_text('[data-testid="rewarded-continue-button"]'))
    await page.click('[data-testid="rewarded-continue-button"]', force=True)
    await page.wait_for_timeout(800)
    print("modal after continue:", await page.locator('[data-testid="result-modal"]').count())
    print("hud-lives after revive:", await page.inner_text('[data-testid="hud-lives"]'))
    await page.screenshot(path=".screenshots/revived.png", quality=40, full_page=False)
    ok = await lose_until_modal()
    print("2nd game over:", ok, "revive btn:", await page.locator('[data-testid="revive-video-button"]').count(), "lives:", await page.inner_text('[data-testid="hud-lives"]'))
    # test cancel path
    await page.click('[data-testid="revive-video-button"]', force=True)
    await page.wait_for_selector('[data-testid="rewarded-cancel-button"]', timeout=5000)
    await page.click('[data-testid="rewarded-cancel-button"]', force=True)
    await page.wait_for_timeout(500)
    print("after cancel modal:", await page.locator('[data-testid="result-modal"]').count(), "gate:", await page.locator('[data-testid="rewarded-gate-screen"]').count())
    await page.screenshot(path=".screenshots/gameover2.png", quality=40, full_page=False)
except Exception as e:
    print("ERR", e)
    await page.screenshot(path=".screenshots/err2.png", quality=40, full_page=False)
