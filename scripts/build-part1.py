"""
產生 Part 1 的 26 張場景圖（public/images/part1/s_*.svg）與 src/data/listening_p1_bank.json
用法: python scripts/build-part1.py，之後再執行 python scripts/gen-audio.py 產生音檔
"""
import json
import random

SKIN, INK, WOOD, LEAF, GREY, SKY = "#f2cfae", "#4a4a45", "#c39a6b", "#7f9f6a", "#a9b0a6", "#d9e8ea"
BLUE, TEAL, RUST, GOLD, PLUM, CREAM = "#6f9bb8", "#6aa597", "#c9825c", "#d9b25f", "#9a86ad", "#f6eedb"


def rect(x, y, w, h, c, r=4, s=INK):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}" stroke="{s}" stroke-width="2"/>'


def circ(x, y, r, c, s=INK):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" stroke="{s}" stroke-width="2"/>'


def line(pts, c=INK, w=3):
    return f'<polyline points="{" ".join(f"{x},{y}" for x, y in pts)}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'


def path(d, c, s=INK, w=2):
    return f'<path d="{d}" fill="{c}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"/>'


def limb(pts, c, w):
    return line(pts, INK, w + 4) + line(pts, c, w)


def person(x, y, top, la, ra, hair="short", hc="#5b4636", pants="#66727a", sit=0, look=1, hat="", apron=False):
    """x,y：站姿為腳底，坐姿為椅面；la/ra：左右手相對肩膀的位置；sit：0 站、1 朝右坐、-1 朝左坐；look：臉的方向，0 為背影"""
    hip = y - 6 if sit else y - 72
    sh = hip - 58
    hy = sh - 27
    o = ""
    if hair == "long":
        o += path(f"M{x-20},{hy} C{x-24},{hy+40} {x-16},{sh+22} {x-8},{sh+22} L{x+8},{sh+22} C{x+16},{sh+22} {x+24},{hy+40} {x+20},{hy}Z", hc)
    if sit:
        for d in (0, 8):
            o += limb([(x + d * sit, hip), (x + (36 + d) * sit, hip + 2), (x + (36 + d) * sit, hip + 50)], pants, 13)
            o += f'<ellipse cx="{x+(42+d)*sit}" cy="{hip+56}" rx="12" ry="6" fill="{INK}"/>'
    else:
        for d in (-9, 9):
            o += limb([(x + d, hip), (x + d, y - 8)], pants, 13) + f'<ellipse cx="{x+d+3*look}" cy="{y-3}" rx="11" ry="6" fill="{INK}"/>'
    arms = [limb([(x - 17, sh + 9), (x - 17 + la[0] * .45 - 5, sh + 9 + la[1] * .5 + 8), (x - 17 + la[0], sh + 9 + la[1])], top, 9) + circ(x - 17 + la[0], sh + 9 + la[1], 6, SKIN),
            limb([(x + 17, sh + 9), (x + 17 + ra[0] * .45 + 5, sh + 9 + ra[1] * .5 + 8), (x + 17 + ra[0], sh + 9 + ra[1])], top, 9) + circ(x + 17 + ra[0], sh + 9 + ra[1], 6, SKIN)]
    o += rect(x - 6, sh - 10, 12, 16, SKIN, 3)
    o += path(f"M{x-20},{sh+4} Q{x-18},{sh-3} {x-8},{sh-3} L{x+8},{sh-3} Q{x+18},{sh-3} {x+20},{sh+4} L{x+17},{hip+8} L{x-17},{hip+8}Z", top)
    if apron:
        o += rect(x - 13, sh + 16, 26, 50, "#fffaf0", 3)
    o += circ(x, hy, 18, hc if look == 0 else SKIN)
    if look:
        o += circ(x + 5 * look - 5, hy, 1.8, INK) + circ(x + 5 * look + 6, hy, 1.8, INK) + path(f"M{x+4*look-4},{hy+7} q4,4 9,0", "none")
        o += path(f"M{x-19},{hy+1} C{x-22},{hy-26} {x+22},{hy-26} {x+19},{hy+1} C{x+12},{hy-10} {x-6},{hy-9} {x-19},{hy+1}Z", hc)
    if hair == "bun":
        o += circ(x, hy - 24, 8, hc)
    if hat == "chef":
        o += path(f"M{x-15},{hy-12} L{x-17},{hy-30} C{x-28},{hy-48} {x+28},{hy-48} {x+17},{hy-30} L{x+15},{hy-12}Z", "#fffdf6")
    if hat == "helmet":
        o += path(f"M{x-24},{hy-8} L{x+26},{hy-8} L{x+18},{hy-10} C{x+18},{hy-30} {x-18},{hy-30} {x-18},{hy-10}Z", GOLD)
    return o + "".join(arms)


def ground(c="#e6dfc8", y=300):
    return f'<rect y="{y}" width="640" height="{360-y}" fill="{c}"/>' + line([(0, y), (640, y)], "#b9b199", 2)


def tree(x, y, k=1.0):
    return rect(x - 7 * k, y - 70 * k, 14 * k, 70 * k, WOOD) + circ(x, y - 100 * k, 42 * k, LEAF) + circ(x - 26 * k, y - 78 * k, 26 * k, LEAF) + circ(x + 26 * k, y - 78 * k, 26 * k, LEAF)


def plant(x, y):
    return "".join(path(f"M{x},{y-28} q{d},-22 {d*2},-34 q{-d*1.4},4 {-d*2},34Z", LEAF) for d in (-14, -5, 5, 14)) + path(f"M{x-18},{y-30} L{x+18},{y-30} L{x+13},{y} L{x-13},{y}Z", RUST)


def table(x, y, w, h=70, c=WOOD):
    return rect(x + 12, y + 8, 10, h, c) + rect(x + w - 22, y + 8, 10, h, c) + rect(x, y, w, 12, c)


def chair(x, y, d=1):
    return rect(x - 22, y, 44, 9, GOLD) + rect(x - 22 if d > 0 else x + 14, y - 56, 8, 58, GOLD) + rect(x - 20, y + 9, 7, 44, GOLD) + rect(x + 13, y + 9, 7, 44, GOLD)


def bike(x, y, c=TEAL):
    w = lambda cx: circ(cx, y - 30, 30, "none") + circ(cx, y - 30, 4, GREY)
    return w(x - 52) + w(x + 52) + line([(x - 52, y - 30), (x - 18, y - 78), (x + 34, y - 78), (x, y - 30), (x - 52, y - 30)], c, 6) + line([(x - 22, y - 90), (x, y - 30)], c, 6) + line([(x + 52, y - 30), (x + 30, y - 94), (x + 46, y - 98)], c, 6) + rect(x - 36, y - 96, 28, 8, INK)


def car(x, y, c):
    return path(f"M{x},{y-14} L{x},{y-40} Q{x+6},{y-46} {x+24},{y-48} L{x+42},{y-76} L{x+100},{y-76} L{x+122},{y-48} Q{x+146},{y-46} {x+148},{y-34} L{x+148},{y-14}Z", c) + path(f"M{x+36},{y-50} L{x+48},{y-69} L{x+68},{y-69} L{x+68},{y-50}Z", SKY) + path(f"M{x+75},{y-69} L{x+96},{y-69} L{x+110},{y-50} L{x+75},{y-50}Z", SKY) + circ(x + 34, y - 14, 15, INK) + circ(x + 34, y - 14, 6, GREY) + circ(x + 116, y - 14, 15, INK) + circ(x + 116, y - 14, 6, GREY)


def box(x, y, w=56, h=42):
    return rect(x, y - h, w, h, "#d5b083", 2) + rect(x + w / 2 - 5, y - h, 10, h, "#e8d3ad", 0, "none")


def window(x, y, w, h):
    return rect(x, y, w, h, SKY) + line([(x + w / 2, y), (x + w / 2, y + h)]) + line([(x, y + h / 2), (x + w, y + h / 2)])


def shelf(x, y, w, rows, h=52):
    return rect(x, y, w, rows * h + 8, "#e9d9b8") + "".join(line([(x, y + h * (i + 1)), (x + w, y + h * (i + 1))], INK, 4) for i in range(rows))


def books(x, y, n):
    return "".join(rect(x + i * 14, y - 34 - (i * 7) % 9, 13, 34 + (i * 7) % 9, (BLUE, RUST, GOLD, TEAL, PLUM)[i % 5], 1) for i in range(n))


G = ground()
# (檔名, 圖片說明, 口音, 旁白, 難度, 圖, 正解, 正解中文, [錯誤選項, 中文]×3)
S = [
 ("watering", "一位女士拿著澆水壺替窗邊的盆栽澆水", "US", "A", 1, G + window(380, 60, 150, 120) + table(350, 230, 200) + plant(400, 230) + plant(470, 230) + person(250, 300, TEAL, (20, 40), (68, 22), "long") + '<g transform="translate(-6,24)">' + path("M338,150 l36,0 l-4,38 l-30,0Z M374,160 l26,-14", BLUE) + "".join(line([(402 + i * 5, 152 + i * 4), (404 + i * 5, 164 + i * 4)], BLUE, 3) for i in range(3)) + "</g>",
  "She's watering some plants.", "她正在幫植物澆水。", [("She's opening a window.", "她正在開窗。"), ("She's cutting some flowers.", "她正在剪花。"), ("She's washing some dishes.", "她正在洗碗。")]),
 ("cycling", "一位戴安全帽的男士在樹旁騎腳踏車", "GB", "B", 1, G + tree(110, 300) + tree(540, 300, 1.15) + bike(320, 312) + person(298, 226, RUST, (60, 26), (48, 26), sit=1, hat="helmet"),
  "He's riding a bicycle past some trees.", "他正騎腳踏車經過樹旁。", [("He's repairing a bicycle.", "他正在修理腳踏車。"), ("He's climbing a tree.", "他正在爬樹。"), ("He's taking off his helmet.", "他正在脫安全帽。")]),
 ("handshake", "兩個人在辦公室裡握手，旁邊有盆栽", "CA", "A", 1, G + window(240, 50, 160, 110) + plant(560, 300) + person(260, 300, BLUE, (6, 48), (42, 28)) + person(380, 300, PLUM, (-44, 28), (-4, 48), "long", look=-1),
  "They're shaking hands.", "他們正在握手。", [("They're sitting across from each other.", "他們面對面坐著。"), ("They're moving some furniture.", "他們正在搬家具。"), ("They're looking out the window.", "他們正看著窗外。")]),
 ("ladder", "一位男士站在梯子上用滾筒油漆牆面", "AU", "B", 2, G + rect(300, 40, 260, 260, "#efe4c9") + rect(300, 40, 140, 120, TEAL, 0, "none") + line([(236, 300), (262, 110)], WOOD, 8) + line([(312, 300), (286, 110)], WOOD, 8) + "".join(line([(258 - i * 7, 150 + i * 42), (292 + i * 6, 150 + i * 42)], WOOD, 6) for i in range(4)) + person(275, 236, GOLD, (10, 40), (76, -30)) + line([(368, 85), (390, 74)], INK, 4) + rect(386, 56, 16, 38, CREAM) + rect(470, 262, 44, 38, GREY),
  "A man is standing on a ladder.", "一位男士正站在梯子上。", [("A man is carrying a bucket.", "一位男士正提著水桶。"), ("A man is folding up a ladder.", "一位男士正在收梯子。"), ("A man is hanging a picture.", "一位男士正在掛畫。")]),
 ("cart", "一位女士在超市推著購物車，旁邊是貨架", "US", "A", 1, G + shelf(400, 70, 200, 4) + "".join(circ(420 + i * 26, 110 + j * 52, 11, (RUST, GOLD, LEAF)[(i + j) % 3]) for i in range(7) for j in range(4)) + person(190, 300, PLUM, (62, 40), (44, 40), "bun") + path("M262,206 L356,206 L342,258 L276,258Z", "#e8ece6") + line([(300, 206), (302, 258)], GREY, 2) + line([(326, 206), (320, 258)], GREY, 2) + line([(250, 198), (262, 206), (280, 284), (342, 284)]) + circ(284, 294, 7, INK) + circ(338, 294, 7, INK),
  "A woman is pushing a shopping cart.", "一位女士正推著購物車。", [("A woman is paying for some groceries.", "一位女士正在結帳。"), ("A woman is stocking the shelves.", "一位女士正在補貨。"), ("A woman is putting on a jacket.", "一位女士正在穿外套。")]),
 ("busstop", "三個人在公車站牌旁等車", "GB", "A", 2, G + rect(120, 80, 400, 16, GREY) + rect(130, 96, 10, 204, GREY) + rect(500, 96, 10, 204, GREY) + rect(150, 110, 336, 120, SKY) + rect(560, 110, 8, 190, INK) + circ(564, 96, 28, BLUE) + rect(550, 86, 28, 18, CREAM) + person(220, 300, RUST, (0, 50), (0, 50)) + person(320, 300, TEAL, (0, 50), (6, 48), "long") + person(420, 300, GOLD, (0, 50), (2, 50), hc="#8a8a86", look=-1) + rect(418, 236, 34, 32, PLUM),
  "Some people are waiting at a bus stop.", "有些人正在公車站等車。", [("Some people are getting off a bus.", "有些人正在下公車。"), ("Some people are crossing the street.", "有些人正在過馬路。"), ("Some people are sitting on a bench.", "有些人正坐在長椅上。")]),
 ("carrybox", "一位男士雙手抱著紙箱走向門口", "US", "B", 1, G + rect(440, 90, 110, 210, WOOD) + circ(536, 200, 5, GOLD) + person(260, 300, BLUE, (48, 26), (22, 26)) + box(262, 238, 68, 50),
  "He's carrying a box.", "他正抱著一個箱子。", [("He's locking a door.", "他正在鎖門。"), ("He's writing on a box.", "他正在箱子上寫字。"), ("He's sweeping the floor.", "他正在掃地。")]),
 ("emptytable", "空會議室裡，桌子兩旁擺著椅子，沒有人", "CA", "B", 2, G + rect(210, 50, 220, 100, "#fffdf6") + chair(150, 246, 1) + chair(230, 246, 1) + chair(410, 246, -1) + chair(490, 246, -1) + table(170, 214, 300, 78),
  "Some chairs have been placed around a table.", "桌子四周擺了一些椅子。", [("Some chairs have been stacked in a corner.", "一些椅子疊在角落。"), ("Some people are gathered around a table.", "有些人聚在桌子旁。"), ("A table is being moved out of a room.", "一張桌子正被搬出房間。")]),
 ("boats", "幾艘小船停靠在碼頭旁，水面平靜", "AU", "A", 2, '<rect y="210" width="640" height="150" fill="#bcd6d8"/>' + rect(0, 226, 250, 14, WOOD) + "".join(rect(20 + i * 60, 240, 10, 60, WOOD) for i in range(4)) + "".join(path(f"M{x},{y} L{x+120},{y} L{x+100},{y+30} L{x+18},{y+30}Z", c) + line([(x + 58, y), (x + 58, y - 100)], WOOD, 5) + path(f"M{x+64},{y-96} L{x+64},{y-14} L{x+110},{y-14}Z", CREAM) for x, y, c in ((270, 240, RUST), (420, 268, TEAL), (120, 300, GOLD))),
  "Some boats are floating on the water.", "幾艘船浮在水面上。", [("Some people are fishing from the end of a dock.", "有些人正在碼頭盡頭釣魚。"), ("A boat is passing under a bridge.", "一艘船正從橋下通過。"), ("Passengers are boarding a ship.", "乘客正在登船。")]),
 ("reading", "一位女士坐在公園長椅上看書", "US", "A", 1, G + tree(520, 300, 1.2) + rect(170, 238, 220, 12, WOOD) + rect(170, 190, 220, 12, WOOD) + rect(170, 212, 220, 12, WOOD) + rect(184, 250, 8, 50, INK) + rect(368, 250, 8, 50, INK) + person(260, 242, GOLD, (44, 26), (28, 26), "long", sit=1) + path("M288,204 L312,212 L336,204 L336,232 L312,240 L288,232Z M312,212 L312,240", CREAM),
  "She's reading a book on a bench.", "她正坐在長椅上看書。", [("She's standing under a tree.", "她正站在樹下。"), ("She's putting a book on a shelf.", "她正把書放到架上。"), ("She's painting a bench.", "她正在油漆長椅。")]),
 ("chef", "一位戴廚師帽的男士在爐子前攪拌鍋子", "GB", "B", 1, G + rect(330, 212, 200, 88, GREY) + "".join(circ(360 + i * 46, 236, 8, INK) for i in range(4)) + rect(370, 166, 90, 44, BLUE) + line([(360, 178), (370, 178)], INK, 7) + line([(460, 178), (470, 178)], INK, 7) + person(270, 300, "#fffaf0", (30, 48), (112, 4), hat="chef", apron=True) + line([(400, 185), (410, 140)], WOOD, 6) + "".join(path(f"M{400+i*20},130 q-8,-12 0,-22 q8,-10 0,-22", "none", GREY) for i in range(1, 3)),
  "A chef is stirring a pot.", "一位廚師正在攪拌鍋子。", [("A chef is serving some customers.", "一位廚師正在為客人上菜。"), ("A chef is washing his hands.", "一位廚師正在洗手。"), ("A chef is setting a table.", "一位廚師正在擺餐具。")]),
 ("sweeping", "一位男士在店門口用掃把掃地", "CA", "B", 2, G + rect(360, 70, 220, 230, "#e9d9b8") + rect(440, 150, 70, 150, WOOD) + path("M350,70 L590,70 L604,104 L336,104Z", TEAL) + person(230, 300, RUST, (54, 24), (36, 40), hc="#8a8a86") + line([(262, 138), (310, 278)], WOOD, 6) + path("M300,272 L322,266 L338,300 L298,300Z", GOLD),
  "He's using a broom.", "他正在用掃把。", [("He's opening a store.", "他正在開店門。"), ("He's fixing a roof.", "他正在修屋頂。"), ("He's wiping a window.", "他正在擦窗戶。")]),
 ("parking", "三輛汽車並排停在路邊，後面有樹", "US", "B", 2, tree(120, 250) + tree(320, 250) + tree(520, 250) + ground("#cfcdc2", 250) + car(30, 306, BLUE) + car(244, 306, RUST) + car(458, 306, GOLD),
  "Some cars are parked in a row.", "幾輛車停成一排。", [("Some cars are being washed.", "幾輛車正在被清洗。"), ("Some cars are stopped at a traffic light.", "幾輛車停在紅燈前。"), ("Some trees are being cut down.", "幾棵樹正被砍下。")]),
 ("phone", "一位女士站在窗邊講電話", "AU", "A", 1, G + window(340, 50, 220, 160) + person(260, 300, BLUE, (10, 48), (4, -26), "bun") + rect(273, 134, 8, 22, INK, 2),
  "She's talking on the phone.", "她正在講電話。", [("She's cleaning a window.", "她正在擦窗戶。"), ("She's typing on a computer.", "她正在用電腦打字。"), ("She's taking a photograph.", "她正在拍照。")]),
 ("dog", "一位女士在公園遛狗", "GB", "A", 1, G + tree(90, 300) + tree(560, 300, .9) + person(240, 300, GOLD, (4, 48), (40, 34), "long") + path("M297,213 Q340,214 366,250", "none", RUST, 3) + path("M360,262 Q360,246 378,246 L436,246 Q446,238 450,226 L468,226 Q486,232 482,248 L466,254 L460,272 L460,300 L450,300 L448,278 L388,278 L386,300 L376,300 L372,276 Q360,272 360,262Z", "#b98d62") + circ(466, 238, 2, INK) + path("M362,256 q-16,-6 -18,-24", "none", "#b98d62", 7),
  "A woman is walking a dog.", "一位女士正在遛狗。", [("A woman is feeding some birds.", "一位女士正在餵鳥。"), ("A dog is lying on the grass.", "一隻狗正躺在草地上。"), ("A dog is jumping over a fence.", "一隻狗正跳過圍欄。")]),
 ("library", "一位女士伸手從書架上拿書", "US", "A", 2, G + shelf(330, 60, 230, 4, 58) + "".join(books(340, 118 + i * 58, 15 - i) for i in range(4)) + person(290, 300, TEAL, (4, 48), (54, -36), "long"),
  "She's reaching for a book.", "她正伸手拿書。", [("She's sitting at a desk.", "她正坐在書桌前。"), ("She's building some shelves.", "她正在組裝書架。"), ("She's reading to some children.", "她正唸書給小朋友聽。")]),
 ("carwash", "一位男士用水管沖洗汽車", "AU", "B", 2, G + tree(580, 300, .9) + car(330, 306, BLUE) + person(200, 300, RUST, (50, 34), (40, 30)) + line([(255, 206), (282, 200)], INK, 7) + "".join(line([(290, 200), (344 + i * 14, 226 + i * 12)], "#8fbccb", 3) for i in range(4)) + path("M250,210 Q200,290 90,304", "none", LEAF, 5),
  "He's washing a car.", "他正在洗車。", [("He's getting into a car.", "他正要上車。"), ("He's watering a garden.", "他正在替花園澆水。"), ("He's changing a tire.", "他正在換輪胎。")]),
 ("umbrellas", "戶外有兩張撐著陽傘的桌子，沒有人坐", "CA", "A", 3, G + "".join(line([(x, 300), (x, 90)], WOOD, 7) + path(f"M{x-100},126 Q{x},40 {x+100},126Z", c) + table(x - 70, 224, 140, 68) + chair(x - 100, 246, 1) + chair(x + 100, 246, -1) for x, c in ((170, RUST), (470, TEAL))),
  "The tables are shaded by umbrellas.", "桌子上方有陽傘遮陽。", [("The umbrellas are being folded up.", "陽傘正在被收起來。"), ("Customers are sitting outside at small tables.", "顧客正坐在戶外的小桌旁。"), ("A waiter is clearing the tables.", "服務生正在收拾桌子。")]),
 ("truck", "一位男士把箱子搬上貨車後車廂", "US", "B", 2, G + rect(300, 110, 200, 160, CREAM) + rect(306, 120, 80, 142, "#8b8f86") + path("M500,160 L560,160 L590,212 L590,270 L500,270Z", TEAL) + path("M514,172 L552,172 L572,210 L514,210Z", SKY) + circ(350, 278, 24, INK) + circ(350, 278, 9, GREY) + circ(546, 278, 24, INK) + circ(546, 278, 9, GREY) + box(330, 262, 50, 40) + person(210, 300, GOLD, (62, 14), (34, 14)) + box(238, 214, 62, 44) + box(90, 300) + box(110, 258),
  "He's loading boxes into a truck.", "他正把箱子搬上貨車。", [("He's driving a truck.", "他正在開貨車。"), ("He's opening a package on a table.", "他正在桌上拆包裹。"), ("He's repairing an engine.", "他正在修引擎。")]),
 ("guitar", "一位男士坐在椅子上彈吉他", "GB", "B", 1, G + rect(256, 246, 60, 10, WOOD) + rect(262, 256, 7, 44, WOOD) + rect(302, 256, 7, 44, WOOD) + circ(306, 212, 28, RUST) + circ(338, 208, 21, RUST) + circ(322, 210, 8, INK) + line([(350, 204), (440, 168)], WOOD, 9) + rect(434, 154, 26, 16, INK) + person(286, 248, PLUM, (40, 30), (84, -4), sit=1),
  "A man is playing the guitar.", "一位男士正在彈吉他。", [("A man is singing on a stage.", "一位男士正在舞台上唱歌。"), ("A man is moving a chair.", "一位男士正在搬椅子。"), ("A man is listening to a radio.", "一位男士正在聽收音機。")]),
 ("desk", "一位女士坐在辦公桌前用電腦，桌上有檯燈", "CA", "A", 1, G + chair(208, 246, 1) + table(270, 206, 250, 84) + rect(372, 122, 100, 66, INK) + rect(378, 128, 88, 54, SKY) + rect(414, 188, 16, 18, GREY) + rect(296, 198, 60, 8, GREY) + line([(500, 206), (500, 150), (478, 134)], RUST, 5) + path("M462,128 L488,122 L486,146Z", GOLD) + person(214, 244, TEAL, (112, 10), (84, 10), "bun", sit=1),
  "She's working at a computer.", "她正在用電腦工作。", [("She's turning on a lamp.", "她正在開檯燈。"), ("She's speaking to a group.", "她正在對一群人說話。"), ("She's arranging some chairs.", "她正在排椅子。")]),
 ("clothes", "店裡的衣架上掛著幾件衣服", "AU", "B", 2, G + line([(130, 100), (510, 100)], INK, 7) + line([(150, 100), (150, 296)], INK, 7) + line([(490, 100), (490, 296)], INK, 7) + "".join(line([(x, 100), (x, 116)]) + path(f"M{x-12},116 L{x+12},116 L{x+34},136 L{x+24},152 L{x+17},146 L{x+17},212 L{x-17},212 L{x-17},146 L{x-24},152 L{x-34},136Z", c) for x, c in ((200, BLUE), (270, RUST), (340, GOLD), (410, TEAL))),
  "Some clothes are hanging on a rack.", "一些衣服掛在衣架上。", [("Some clothes are being folded.", "一些衣服正在被摺好。"), ("A customer is trying on a shirt in front of a mirror.", "一位顧客正在鏡子前試穿襯衫。"), ("Some shoes are on display.", "陳列著一些鞋子。")]),
 ("line", "幾個人在櫃台前排隊，櫃台後有店員", "US", "A", 2, G + person(500, 300, TEAL, (-30, 40), (4, 40), "bun", look=-1, apron=True) + rect(420, 212, 170, 88, WOOD) + rect(440, 180, 40, 32, INK) + person(350, 300, BLUE, (0, 50), (4, 48)) + person(250, 300, RUST, (0, 50), (0, 50), "long") + person(150, 300, GOLD, (0, 50), (0, 50)),
  "Some people are standing in line.", "有些人正在排隊。", [("Some people are leaving a store.", "有些人正離開商店。"), ("A clerk is wrapping a gift.", "一位店員正在包裝禮物。"), ("A clerk is cleaning a counter.", "一位店員正在擦櫃台。")]),
 ("train", "火車停在月台旁，一位女士拉著行李箱站在車門前", "GB", "A", 2, rect(-10, 70, 520, 200, TEAL, 24) + "".join(rect(30 + i * 90, 104, 66, 56, SKY) for i in range(3)) + rect(330, 100, 70, 164, CREAM) + line([(365, 100), (365, 264)]) + rect(-10, 190, 340, 14, GOLD, 0) + ground("#d8d3c2", 270) + line([(0, 282), (640, 282)], GOLD, 5) + person(470, 330, PLUM, (4, 46), (30, 44), "long", look=-1) + rect(506, 270, 40, 56, RUST) + line([(518, 270), (518, 246)], INK, 3) + line([(518, 246), (530, 246)], INK, 3),
  "A woman is standing beside a train.", "一位女士正站在火車旁。", [("A woman is packing some clothes in a suitcase.", "一位女士正把衣服裝進行李箱。"), ("A train is leaving the station.", "一列火車正離開車站。"), ("Passengers are sitting on a train.", "乘客正坐在火車上。")]),
 ("picture", "一位男士把一幅畫掛到牆上，下方有沙發", "CA", "B", 2, G + rect(330, 226, 230, 60, BLUE, 14) + rect(340, 186, 210, 50, BLUE, 14) + rect(320, 66, 130, 92, CREAM) + path("M330,148 L366,104 L392,132 L412,114 L440,148Z", LEAF) + circ(420, 90, 9, GOLD) + person(270, 300, RUST, (60, -28), (40, -10)),
  "He's hanging a picture on the wall.", "他正把畫掛到牆上。", [("He's painting a picture.", "他正在畫畫。"), ("He's lying on a sofa.", "他正躺在沙發上。"), ("He's moving a sofa to another room.", "他正把沙發搬到別的房間。")]),
 ("bikes", "幾輛腳踏車靠著圍欄停放", "AU", "A", 3, G + "".join(rect(40 + i * 56, 170, 14, 130, CREAM) for i in range(11)) + rect(30, 196, 584, 12, CREAM) + rect(30, 254, 584, 12, CREAM) + bike(160, 318, TEAL) + bike(330, 318, RUST) + bike(500, 318, BLUE),
  "Bicycles have been left next to a fence.", "幾輛腳踏車停在圍欄旁。", [("People are riding along a path.", "人們正沿著小路騎車。"), ("A fence is being painted.", "圍欄正在被油漆。"), ("A wheel is being taken off a bicycle.", "正有人把腳踏車的輪子拆下。")]),
]

# 改過選項的題目:音檔換新檔名,避免手機快取到舊音檔
V3 = {"boats", "picture", "train", "clothes", "truck", "umbrellas"}

# 最早的 4 題（l1_001 ~ l1_004）沿用原本的檔名，只換圖
REDRAW = {
    "office_meeting": G + rect(60, 50, 230, 130, "#fffdf6") + line([(84, 156), (130, 116), (170, 134), (256, 76)], TEAL, 6) + line([(84, 78), (150, 78)], RUST, 5)
    + person(330, 300, RUST, (-62, -26), (4, 48), "long", look=1) + person(470, 252, BLUE, (-36, 30), (-14, 30), sit=-1) + person(570, 252, GOLD, (-36, 30), (-14, 30), "bun", sit=-1)
    + table(390, 226, 230, 66) + path("M412,226 L404,196 L440,196 L446,226Z", GREY) + path("M512,226 L504,196 L540,196 L546,226Z", GREY),
    "warehouse_boxes": G + shelf(330, 70, 250, 3, 74) + "".join(box(344 + i * 78, 142 + j * 74, 62, 50) for i in range(3) for j in range(3)) + line([(262, 170), (262, 292), (306, 292)], INK, 6) + circ(262, 292, 10, GREY)
    + box(270, 288, 50, 44) + person(170, 300, BLUE, (30, 34), (24, 30), hat="helmet") + rect(180, 190, 34, 44, CREAM) + line([(187, 204), (206, 204)], GREY, 2) + line([(187, 214), (206, 214)], GREY, 2),
    "cafe_laptop": G + window(380, 50, 170, 120) + plant(560, 300) + chair(214, 246, 1) + table(270, 208, 220, 82) + path("M310,208 L386,208 L400,160 L326,160Z", GREY) + rect(430, 182, 28, 26, CREAM) + path("M458,188 q14,6 0,14", "none")
    + "".join(path(f"M{438+i*12},174 q-6,-8 0,-16", "none", GREY) for i in range(2)) + person(220, 244, TEAL, (100, 10), (74, 10), sit=1),
    "lab_inspection": G + rect(250, 212, 330, 88, CREAM) + rect(440, 118, 104, 68, INK) + rect(446, 124, 92, 56, SKY) + rect(484, 186, 16, 26, GREY) + rect(296, 200, 64, 12, INK) + line([(346, 202), (350, 160), (326, 142)], GREY, 9) + line([(306, 136), (332, 172)], INK, 12) + rect(304, 184, 40, 6, GREY)
    + person(226, 300, "#fffdf6", (58, 14), (70, 6), "bun") + line([(226, 172), (226, 236)], GREY, 2),
}


def main() -> None:
    for name, body in REDRAW.items():
        with open(f"public/images/part1/{name}.svg", "w", encoding="utf-8", newline="\n") as fp:
            fp.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#fbf5e6"/>{body}</svg>\n')
    out = []
    for i, (slug, alt, acc, who, diff, body, en, zh, wrong) in enumerate(S):
        sid = f"l1_{5 + i:03d}"
        img = f"images/part1/s_{slug}.svg"
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#fbf5e6"/>{body}</svg>\n'
        with open(f"public/{img}", "w", encoding="utf-8", newline="\n") as fp:
            fp.write(svg)
        opts = [(en, zh), *wrong]
        random.Random(sid + slug).shuffle(opts)
        ans = opts.index((en, zh))
        out.append({
            "id": sid, "part": 1, "difficulty": diff, "domains": ["TOEIC_Core"], "audio": f"audio/{sid}_{'v3' if slug in V3 else 'v2'}.mp3", "image": img, "image_alt": alt,
            "script": [{"speaker": who, "accent": f"en-{acc}", "text": f"{'ABCD'[k]}. {o[0]}", "zh": f"({'ABCD'[k]}) {o[1]}"} for k, o in enumerate(opts)],
            "questions": [{"q_id": "q1", "question_en": "Choose the statement that best describes the picture.", "options": [o[0] for o in opts],
                           "answer_index": ans, "explanation_zh": f"圖中是{alt}，所以選「{zh.rstrip('。')}」。"}],
        })
    assert len({x["image"] for x in out}) == len(out) == 26
    with open("src/data/listening_p1_bank.json", "w", encoding="utf-8", newline="\n") as fp:
        json.dump(out, fp, ensure_ascii=False, indent=1)
    print(f"Part 1: {len(out)} 題")


if __name__ == "__main__":
    main()
