# Projde ostrou appku v emulátoru Androidu klepáním na texty, jako člověk, i s okny systému. Ke každému kroku uloží snímek.
import re, subprocess, sys, time
import xml.etree.ElementTree as ET

OUT = sys.argv[1]
count = 0


def adb(*args):
    return subprocess.run(['adb', *args], capture_output=True, timeout=60).stdout


def nodes():
    xml = adb('exec-out', 'uiautomator', 'dump', '/dev/tty').decode('utf-8', 'replace')
    a, b = xml.find('<?xml'), xml.rfind('</hierarchy>')
    if a < 0 or b < 0:
        return []
    out = []
    for x in ET.fromstring(xml[a:b + 12]).iter('node'):
        text = x.get('text') or x.get('content-desc') or ''
        x1, y1, x2, y2 = map(int, re.findall(r'-?\d+', x.get('bounds')))
        if text and x2 > x1 and y2 > y1:
            out.append((text, (x1 + x2) // 2, (y1 + y2) // 2))
    return out


def snap(name):
    global count
    count += 1
    with open(f'{OUT}/ostra-{count:02d}-{name}.png', 'wb') as f:
        f.write(adb('exec-out', 'screencap', '-p'))


def find(want, timeout=25, need=True):
    end = time.time() + timeout
    seen = []
    while time.time() < end:
        seen = nodes()
        hit = next((n for n in seen if re.search(want, n[0])), None)
        # Spodní lišta je u samého okraje, obsah pod ní by se klepnutím netrefil
        if hit and hit[2] < (2345 if re.fullmatch(r'\^(Domů|Plán|Trénovat|Pokrok|Profil)\$', want) else 2230):
            return hit
        if hit:
            adb('shell', 'input', 'swipe', '540', '1700', '540', '900', '300')
        time.sleep(0.6)
    if not need:
        return None
    snap('nenasel')
    raise SystemExit(f'NENAŠEL JSEM {want} | na displeji: {" / ".join(n[0] for n in seen)[:900]}')


def tap(want, timeout=25, need=True):
    hit = find(want, timeout, need)
    if hit:
        adb('shell', 'input', 'tap', str(hit[1]), str(hit[2]))
        print('klepnuto:', hit[0][:60].replace('\n', ' '), flush=True)
        time.sleep(1.3)
    return hit


find('Pojď trénovat', 60)
snap('uvod')
tap('^Vyzkoušet bez účtu')
find('Jsem v posilovně')
snap('domu')

tap('^Profil$')
tap('^Připojit hodinky')
tap('^Připojit Health Connect')
tap('^Get started$', 12, need=False)  # úvod Health Connect na telefonu, kde ještě neběžel
find('^Allow all', 30)
snap('povoleni')
tap('^Allow all')
tap('^Allow$')
tap('^Allow$', 6, need=False)  # druhé okno se starší historií
found = find('Přidáno|je připojené|nepustilo', 20)
print('výsledek:', found[0], flush=True)
snap('pripojeno')
tap('^Zpět')
tap('^Pokrok$')
time.sleep(1)
snap('pokrok')
print('pokrok:', ' / '.join(n[0] for n in nodes())[:400], flush=True)

tap('^Domů$')
tap('Jsem v posilovně')
# Pole je hned pod nadpisem, v přehledu prvků se jmenuje pokaždé jinak
adb('shell', 'input', 'tap', '540', str(find('^Co cvičíš\\?')[2] + 205))
time.sleep(1.5)
adb('shell', 'input', 'text', 'bench%s60x8')
time.sleep(1.5)
snap('psani')
tap('^Zapsat Bench press')
if tap('^Allow$', 8, need=False):
    print('upozornění povolená', flush=True)
tap('^Teď ne', 8, need=False)
snap('trenink')
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
time.sleep(1)
snap('zpet')
print('po Zpět:', ' / '.join(n[0] for n in nodes())[:200], flush=True)
print('konec')
