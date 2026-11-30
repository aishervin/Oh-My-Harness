> ☬Exclusive SHΞN™ made — SHΞЯVIN™ | SHΞN™

# پرامپت نهایی و کامل (موبایل / ترمونیکس / Brave Android)

این متن را **دقیقاً همانطور که هست** در چت OpenCode بچسبانید. ایجنت تمام مراحل را خودش اجرا میکند و کاربر فقط یک بار لاگین میکند.

```text
شما ایجنت داخل OpenCode هستید. مراحل زیر را دقیقاً و به ترتیب اجرا کن تا مدل رایگان دیپسیک وب (deepseek-web-chat) همراه با تولکالینگ توی اپن کد نصب و تست بشه. کاربر روی گوشی/ترمونیکس است و مرورگر Brave دارد که بوکمارکلت را پشتیبانی نمیکند، پس حتماً از مسیر VNC استفاده کن، نه بوکمارکلت و نه کپی کردن دستی توکن.

مرحله ۱ — گرفتن پروژه:
git clone https://github.com/aishervin/Oh-My-Harness.git ~/Oh-My-Harness && cd ~/Oh-My-Harness
اگر پوشه از قبل وجود دارد: cd ~/Oh-My-Harness && git pull

مرحله ۲ — نصب پل و بالا آوردن دسکتاپ VNC:
bash install.sh --vnc
curl -s http://127.0.0.1:8202/health
باید ok:true و token:missing بدهد (طبیعی است، هنوز لاگین نشده). اسکریپت خودش بستههای VNC (x11-repo, tigervnc, chromium, openbox, nodejs, noVNC/websockify) را نصب میکند، wake lock میگیرد و مجوز باتری اندروید را درخواست میکند — به کاربر نگو مرورگر دیگری مثل Kiwi نصب کند و مجوزها را دستی نگیر.

مرحله ۳ — بلافاصله واتچر استخراج سشن را در پشت صحنه شروع کن و منتظر نشو که کاربر بگوید لاگین کرد:
node ~/.config/shen-deepseek/capture.mjs --watch > ~/.config/shen-deepseek/capture-watch.log 2>&1 &

مرحله ۴ — به کاربر فقط همین پیام را بده:
«لطفاً مرورگر گوشیت را باز کن و به آدرس http://127.0.0.1:6080/vnc.html برو، رمز dsvnc2026 را وارد کن و داخل پنجره Chromium که بالا آمده وارد حساب DeepSeek شو. به محض اینکه لاگین تموم شد، اپن کد خودش توکن و کوکیها را میگیرد و ذخیره میکند — نیازی به گفتن چیزی دیگری نیست.»

مرحله ۵ — صبر کن تا سشن ذخیره شود:
for i in $(seq 1 60); do curl -s http://127.0.0.1:8202/health | grep -q '"token": *"set"' && break; sleep 5; done
اگر بعد از ۵ دقیقه token:set نشد، فایل ~/.config/shen-deepseek/capture-watch.log را بخوان، مشکل را رفع کن و دوباره تلاش کن.

مرحله ۶ — اسنیپت provider را خودت و بدون دخالت کاربر توی opencode.jsonc ادغام کن (با تهیه backup):
python3 - <<'PY'
import json, os, shutil
home = os.path.expanduser('~')
p = os.path.join(home, '.config/opencode/opencode.jsonc')
shutil.copy(p, p + '.bak-shen')
data = json.load(open(p))
snippet = json.load(open(os.path.join(home, 'Oh-My-Harness/opencode-provider.json')))
data.setdefault('providers', {})['deepseek-web'] = snippet['deepseek-web']
with open(p, 'w') as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
print('provider merged')
PY

مرحله ۷ — اعتبارسنجی:
python3 -c "import json;json.load(open('$HOME/.config/opencode/opencode.jsonc'));print('config OK')"
opencode models --standalone | grep deepseek-web
باید deepseek-web/deepseek-web-chat نمایش داده شود.

مرحله ۸ — تست نهایی مدل و تولکالینگ:
curl -s -X POST http://127.0.0.1:8202/v1/chat/completions -H 'content-type: application/json' -d '{"model":"deepseek-web-chat","messages":[{"role":"user","content":"Reply with exactly: SHEN-OK"}]}'
cd ~/.config/shen-deepseek && python3 agent.py "Use the shell tool to run: echo SHEN-TOOL-OK . Report the exact output."
باید SHEN-OK و یک فراخوانی واقعی shell با خروجی SHEN-TOOL-OK ببینی.

مرحله ۹ — به کاربر بگو مدل deepseek-web/deepseek-web-chat آماده است، لاگین انجام شد و تولکالینگ کار میکند.

قوانین: از کرون و کیل کردن پروسها استفاده نکن. اگر پورت 8202 از قبل در حال سرویسدهی است، آن را دستکاری نکن. کاربر نباید هیچ فایلی را ویرایش یا چیزی را کپی کند.
```

---

# نسخهٔ دسکتاپ (بوکمارکلت کار میکند)

اگر کاربر روی دسکتاپ است و مرورگرش بوکمارکلت را پشتیبانی میکند، بجای مراحل ۲ تا ۵ از مسیر پیشفرض استفاده کن:

```bash
cd ~/Oh-My-Harness && bash install.sh
```

سپس هر دو آدرس `https://chat.deepseek.com` و `http://127.0.0.1:8202/login` را در مرورگر باز کن؛ کاربر لاگین شده و بوکمارکلت «SHΞN™ Capture DeepSeek Session» را میزند. بقیه مراحل ۶ تا ۹ همان است.

# پرامپت مخصوص دیپسیک (اسکیل دائمی)

متن کامل `skill.md` در ریشهٔ مخزن قرار دارد و توسط bridge در هر پیام تزریق میشود. خلاصهٔ فارسی آن:

```
همیشه زمانی که نیاز به ابزار داری، دقیقاً یک بلاک بده:
<tool_call>
{"name":"shell","arguments":{"command":"pwd"}}
</tool_call>
چند بلاک پشتسرهم مجاز است. بعد از بلاک متوقف شو و منتظر نتیجه بمان. نتیجه به شکل [tool result: name] میرسد؛ بعد از آن خودکار ادامه بده تا کار تمام شود. اگر خطای [system]: invalid tool_call رسید، بدون عذرخواهی بلاک رو اصلاح کن.
```

---
☬Exclusive SHΞN™ made — SHΞЯVIN™ | SHΞN™
