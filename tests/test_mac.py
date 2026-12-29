"""Runs mac/mash.lua against a pretend Mac: no Hammerspoon, no real apps."""
from pathlib import Path

import pytest

lupa = pytest.importorskip("lupa")

WORLD = r"""
clock, timers, posted, canvases = 0, {}, {}, 0
app = { level = "Medium", items = {"Low","Medium","High","Extra high","Max"}, open = false, draft = "hi", sent = {},
        bundle = "com.anthropic.claudefordesktop", stopped = 0, menuKey = "e", stubborn = false }
math.randomseed(1)
local function element(a, kids) 
  local e = { a = a, kids = kids }
  function e:attributeValue(n)
    if n == "AXChildren" then return type(self.kids) == "function" and self.kids() or self.kids end
    if n == "AXParent" then return self.parent end
    local v = self.a[n]; if type(v) == "function" then return v() end; return v
  end
  function e:setAttributeValue() return self end
  function e:performAction() if self.press then self.press() end return self end
  return e
end
local field = element({ AXRole="AXTextArea", AXValue=function() return app.draft end })
local label = element({ AXRole="AXPopUpButton", AXTitle=function() return app.level end, AXFrame={x=900,y=700,w=60,h=20} })
local composer = element({ AXRole="AXGroup" }, { field, label })
local window
window = element({ AXRole="AXWindow" }, function()
  local kids = { composer }
  if app.open then
    local menu = {}
    for i, name in ipairs(app.items) do
      menu[i] = element({ AXRole="AXMenuItem", AXTitle=name, AXFrame={x=900,y=500+i*20,w=60,h=20} })
      menu[i].press = function() if not app.stubborn then app.level = name end; app.open = false end
    end
    kids[2] = element({ AXRole="AXMenu" }, menu)
  end
  return kids
end)
field.parent, label.parent, composer.parent = composer, composer, window
local root = element({ AXFocusedUIElement = field })
local names = { [36]="return", [53]="escape", [49]="space" }
local function deliver(e)
  if e.key == "return" and not app.open then app.sent[#app.sent+1] = app.level .. ": " .. app.draft; app.draft = ""
  elseif e.key == "escape" then if app.open then app.open = false else app.stopped = app.stopped + 1 end
  elseif e.key == app.menuKey and #e.mods == 2 then app.open = #app.items > 0
  elseif #e.mods == 0 then app.draft = app.draft .. (e.key == "space" and " " or e.key) end
end
local function newEvent(mods, key, isdown)
  local e = { mods = mods, key = key, down = isdown, props = { rep = 0, user = 0 } }
  function e:setProperty(p, v) self.props[p] = v end
  function e:getProperty(p) return self.props[p] end
  function e:getKeyCode() for c, n in pairs(names) do if n == self.key then return c end end return 0 end
  function e:getFlags() local f = {} for _, m in ipairs(self.mods) do f[m] = true end return f end
  function e:copy() return self end
  function e:post() if self.down and not handler(self) then deliver(self) end end
  return e
end
function type_(key, rep) local e = newEvent({}, key, true); e.props.rep = rep and 1 or 0; e:post() end
local function timer(delay, fn, every)
  local t = { at = clock + delay, fn = fn, every = every }
  function t:stop() self.dead = true end
  timers[#timers+1] = t; return t
end
function advance(seconds)
  local stop = clock + seconds
  while clock < stop do
    clock = clock + 0.005
    for _, t in ipairs({table.unpack(timers)}) do
      if not t.dead and clock >= t.at then if t.every then t.at = clock + t.every else t.dead = true end; t.fn() end
    end
    local live = {} for _, t in ipairs(timers) do if not t.dead then live[#live+1] = t end end; timers = live
  end
end
local win = { frame = function() return {x=0,y=0,w=1200,h=800} end, snapshot = function() return {} end }
local front = { bundleID = function() return app.bundle end, focusedWindow = function() return win end }
local chain = setmetatable({}, { __index = function(t) return function(self) return self end end })
hs = {
  eventtap = { event = { newKeyEvent = newEvent, types = { keyDown = 10 },
    properties = { eventSourceUserData = "user", keyboardEventAutorepeat = "rep" } },
    new = function(_, fn) handler = fn; return { start = function(s) return s end, isEnabled = function() return true end } end },
  axuielement = { applicationElement = function() root.setAttributeValue = function() end; return root end,
    windowElement = function() return window end },
  timer = { secondsSinceEpoch = function() return clock end, doAfter = function(d, f) return timer(d, f) end,
    doEvery = function(d, f) return timer(d, f, d) end },
  canvas = { windowLevels = { screenSaver = 1000 }, new = function() canvases = canvases + 1
    return { level=function() end, clickActivating=function() end, show=function() end,
      replaceElements=function(s, e) drawn = e end, delete=function() canvases = canvases - 1 end } end },
  application = { frontmostApplication = function() return front end, applicationsForBundleID = function() return {} end,
    watcher = { new = function() return chain end, activated = 1, launched = 2 } },
  menubar = { new = function() return { setTitle=function() end, setMenu=function(_, f) menu = f end } end },
  pasteboard = { setContents = function(s) clipboard = s end },
  accessibilityState = function() return true end, screenRecordingState = function() return true end,
}
"""


class Mac:
    def __init__(self, **settings):
        self.lua = lupa.LuaRuntime(unpack_returned_tuples=True)
        self.lua.execute(WORLD)
        for name, value in settings.items():
            self.lua.globals().app[name] = self.lua.table(*value) if isinstance(value, list) else value
        source = (Path(__file__).parents[1] / "mac" / "mash.lua").read_text(encoding="utf-8")
        self.mash = self.lua.execute(source).start()

    def tap(self, count):
        for _ in range(count):
            self.lua.globals().type_("return")
            self.run(0.12)

    def key(self, name, repeat=False):
        self.lua.globals().type_(name, repeat)

    def run(self, seconds):
        self.lua.globals().advance(seconds)

    def write(self, text):
        self.app.draft = text

    @property
    def app(self):
        return self.lua.globals().app

    @property
    def sent(self):
        assert self.lua.globals().canvases == 0, "something was left on screen"
        return list(self.app.sent.values())


def test_single_enter():
    mac = Mac()
    mac.tap(1)
    mac.run(1)
    assert mac.sent == ["Medium: hi"]


def test_boost_then_back():
    mac = Mac()
    mac.tap(3)
    mac.run(3)
    assert mac.sent == ["Extra high: hi"]
    mac.write("easy")
    mac.tap(1)
    mac.run(2)
    assert mac.sent == ["Extra high: hi", "Medium: easy"]


def test_ultrathink_and_back_down():
    mac = Mac()
    mac.tap(5)
    mac.run(3)
    assert mac.sent == ["Max: hi ultrathink"]
    mac.write("x")
    mac.tap(6)
    mac.run(3)
    assert mac.sent[1] == "Max: x"


def test_levels_come_from_the_menu():
    mac = Mac(items=["Low", "Medium", "High"], bundle="com.openai.codex", menuKey="m")
    mac.tap(3)
    mac.run(3)
    assert mac.sent == ["Medium: hi"]


def test_escape_cancels_without_stopping_the_agent():
    mac = Mac()
    mac.tap(3)
    mac.key("escape")
    mac.run(2)
    assert mac.sent == [] and mac.app.draft == "hi"
    assert mac.app.stopped == 0 and not mac.app.open and mac.app.level == "Medium"


@pytest.mark.parametrize("settings", [{"items": []}, {"stubborn": True}, {"level": "Turbo"}])
def test_trouble_sends_nothing(settings):
    mac = Mac(**settings)
    mac.tap(4)
    mac.run(6)
    assert mac.sent == [] and mac.app.draft == "hi" and mac.app.stopped == 0
    mac.lua.execute("menu()[2].fn()")
    assert "mash report" in mac.lua.globals().clipboard


def test_other_apps_and_held_keys_are_left_alone():
    mac = Mac(bundle="com.apple.Notes")
    mac.key("return")
    assert mac.sent == ["Medium: hi"]
    mac = Mac()
    mac.key("return")
    for _ in range(20):
        mac.run(0.03)
        mac.key("return", repeat=True)
    mac.run(1)
    assert mac.app.level == "Medium"


def test_typing_straight_after_enter_keeps_its_order():
    mac = Mac()
    mac.key("return")
    mac.key("a")
    mac.run(1)
    assert mac.sent == ["Medium: hi"] and mac.app.draft == "a"


def test_tapping_on_after_it_sends_does_nothing_more():
    mac = Mac()
    mac.tap(5)
    mac.run(0.6)
    for _ in range(25):
        mac.key("return")
        mac.run(0.2)
    mac.run(3)
    assert mac.sent == ["Max: hi ultrathink"] and mac.app.draft == ""
    mac.write("easy")
    mac.tap(1)
    mac.run(2)
    assert mac.sent[1:] == ["Medium: easy"]


@pytest.mark.parametrize("draft", ["", " \n"])
def test_an_empty_box_is_never_mashed(draft):
    mac = Mac(draft=draft)
    mac.tap(5)
    mac.run(3)
    assert mac.app.level == "Medium" and not any("ultrathink" in text for text in mac.sent)


def test_a_new_message_straight_after_a_mash_still_sends():
    mac = Mac()
    mac.tap(3)
    mac.run(1.6)
    mac.key("a")
    mac.tap(1)
    mac.run(2)
    assert mac.sent == ["Extra high: hi", "Medium: a"]
