--- mash for the Claude and Codex desktop apps, on Hammerspoon.
---
--- One Enter sends. Quick extra Enters raise the thinking level for that
--- message. The app's own effort menu does the switching, behind a still
--- picture of the window, so all you see is the animation.

local M = { hold = 0.25, settle = 0.55, ultrathink = true, sticky = false }

-- How to open the effort menu in each app.
local APPS = {
  ["com.anthropic.claudefordesktop"] = { name = "Claude", mods = { "cmd", "shift" }, key = "e", ultrathink = true },
  ["com.openai.codex"] = { name = "Codex", mods = { "ctrl", "shift" }, key = "m" },
}

local ORDER = { "minimal", "low", "medium", "high", "xhigh", "max", "ultrathink" }
local RANK = {}
for i, level in ipairs(ORDER) do RANK[level] = i end
local ALIASES = { ["light"] = "low", ["extra high"] = "xhigh", ["extra-high"] = "xhigh", ["x-high"] = "xhigh",
  ["maximum"] = "max" }
local COLORS = { minimal = "9696a5", low = "78c896", medium = "50d278", high = "fad746", xhigh = "ff9632",
  max = "ff4b4b", ultrathink = "c88cff" }
local GOLD, ICE = "ffcd28", "6ecdff"
local ENTER, KEYPAD_ENTER, ESC = 36, 76, 53
local MARK = 0x6d617368 -- tags the keys we press, so we don't react to them
local FLIGHT, BLAST = 0.55, 0.22

local event, ax = hs.eventtap.event, hs.axuielement
local now = hs.timer.secondsSinceEpoch
local down, properties = event.types.keyDown, event.properties

local state = "idle" -- idle, held, mashing, switching
local app, field, taps, deadline, queue = nil, nil, 0, nil, {}
local isBlank = false -- nothing in the box to think harder about
local burst, lastEnter = false, 0 -- the Enters of the latest mash, which can run on after it sends
local ladder, boosts, show, ticker, job, wake = nil, {}, nil, nil, nil, nil
local lastReport = "Nothing to report yet: mash in Claude or Codex first."

-- Keys ---------------------------------------------------------------------

local function press(mods, key)
  for _, isDown in ipairs({ true, false }) do
    local e = event.newKeyEvent(mods, key, isDown)
    e:setProperty(properties.eventSourceUserData, MARK)
    e:post()
  end
end

local function replay(e)
  e:setProperty(properties.eventSourceUserData, MARK)
  e:post()
end

-- Reading the app through Accessibility ------------------------------------

local function get(element, name)
  local ok, value = pcall(function() return element:attributeValue(name) end)
  if ok then return value end
end

--- The level an element's label names, if that's all the label says.
local function levelOf(element)
  for _, name in ipairs({ "AXTitle", "AXDescription", "AXValue" }) do
    local text = get(element, name)
    if type(text) == "string" and #text > 0 and #text < 60 then
      text = text:lower():gsub("^%s+", ""):gsub("%s+$", "")
      text = text:gsub("^effort[:%s]+", ""):gsub("%s+effort$", ""):gsub("%s*%(default%)$", "")
      text = ALIASES[text] or text
      if RANK[text] and text ~= "ultrathink" then return text end
    end
  end
end

--- Walk the tree under `root`, newest branches first, within limits.
local function walk(root, limit, visit)
  local pending, head, stopAt = { root }, 1, now() + 0.35
  while pending[head] and head <= limit and now() < stopAt do
    local element = pending[head]
    head = head + 1
    if visit(element) then return element end
    local children = get(element, "AXChildren") or {}
    for i = #children, 1, -1 do pending[#pending + 1] = children[i] end
  end
end

--- The effort label near the message box.
local function findLabel()
  local above = field
  for _ = 1, 10 do
    above = above and get(above, "AXParent")
    if not above or get(above, "AXRole") == "AXWindow" then return end
    local found = walk(above, 400, function(e) return levelOf(e) ~= nil end)
    if found then return found end
  end
end

local PICKABLE = { AXMenuItem = true, AXMenuItemRadio = true, AXRadioButton = true, AXButton = true, AXRow = true,
  AXCheckBox = true, AXStaticText = true }

--- Levels in the open menu: { level = element }, and which one is ticked.
local function findMenu(window)
  local items, count, ticked = {}, 0, nil
  local box = show.label and get(show.label, "AXFrame")
  walk(window, 4000, function(e)
    local level = PICKABLE[get(e, "AXRole")] and levelOf(e)
    if level then
      local frame = get(e, "AXFrame")
      local isLabel = box and frame and math.abs(frame.x - box.x) < 3 and math.abs(frame.y - box.y) < 3
      if not isLabel and not items[level] then
        items[level], count = e, count + 1
        local mark, value = get(e, "AXMenuItemMarkChar"), get(e, "AXValue")
        if (type(mark) == "string" and mark ~= "") or value == true or value == 1 or get(e, "AXSelected") == true then
          ticked = level
        end
      end
    end
  end)
  if count >= 2 then return items, ticked end
end

--- What we could see, for working out why something failed.
local function report(why)
  local lines = { "mash report: " .. why, "app: " .. app.name .. " " .. (app.version or "?"),
    "level label: " .. tostring(show and show.label and levelOf(show.label)), "controls:" }
  walk(app.window, 1500, function(e)
    local role = get(e, "AXRole")
    if role == "AXSlider" or role == "AXMenuItem" or role == "AXPopUpButton" or role == "AXMenuButton"
      or role == "AXRadioButton" or (PICKABLE[role] and levelOf(e)) then
      local text = get(e, "AXTitle") or get(e, "AXDescription") or get(e, "AXValue")
      lines[#lines + 1] = ("  %s %q"):format(role, tostring(text):sub(1, 30))
    end
  end)
  lastReport = table.concat(lines, "\n")
end

-- The show -----------------------------------------------------------------

local function color(hex, alpha)
  return { hex = "#" .. hex, alpha = alpha or 1 }
end

local function text(string_, hex, size, x, y, w, align, alpha)
  return { type = "text", text = string_, textColor = color(hex, alpha), textSize = size, textFont = "Menlo-Bold",
    textAlignment = align, frame = { x = x, y = y, w = w, h = size * 1.6 } }
end

local W, H = 360, 170 -- the stage; the label sits at the bottom, 110 in from the right

local function draw()
  local t, elements = now(), {}
  local baseY, middle = H - 18, W - 110
  local label
  if show.note then
    label = show.note
    elements[1] = { type = "rectangle", action = "fill", fillColor = color("1b1c26"),
      roundedRectRadii = { xRadius = 8, yRadius = 8 }, frame = { x = 0, y = H - 32, w = W, h = 28 } }
    elements[2] = text(label, "ffffff", 12, 8, H - 27, W - 16, "center")
  elseif show.level then
    local changed = show.level ~= show.baseline
    label = (changed and (show.baseline .. " → ") or "") .. show.level
    local width = #label * 8 + 66
    local left = math.min(W - width, middle - width / 2)
    elements[1] = { type = "rectangle", action = "fill", fillColor = color("1b1c26"),
      roundedRectRadii = { xRadius = 8, yRadius = 8 }, frame = { x = left, y = H - 32, w = width, h = 28 } }
    elements[2] = text(label, COLORS[show.level], 13, left + 8, H - 28, width - 56, "left")
    if deadline then
      local rest = math.max(0, math.min(1, (deadline - t) / M.settle))
      elements[3] = { type = "rectangle", action = "fill", fillColor = color(COLORS[show.level]),
        frame = { x = left + width - 46, y = H - 20, w = math.max(0.1, 38 * rest), h = 3 } }
    end
  end
  for _, shell in ipairs(show.shells) do
    local p = (t - shell.start) / FLIGHT
    local hex = shell.sign > 0 and GOLD or ICE
    local function at(q)
      return middle + shell.sign * shell.reach * q, baseY - 24 - 4 * shell.peak * q * (1 - q) + 18 * q
    end
    for i = 1, 7 do -- smoke
      local q = p - i * 0.05
      if q > 0 and q < 1 then
        local x, y = at(q)
        elements[#elements + 1] = { type = "circle", action = "fill", radius = 4 - i * 0.4, center = { x = x, y = y },
          fillColor = color(hex, 0.5 - i * 0.06) }
      end
    end
    if p < 1 then
      local x, y = at(p)
      elements[#elements + 1] = text(shell.sign > 0 and "+1" or "−1", hex, 20, x - 25, y - 14, 50, "center")
    elseif t < shell.start + FLIGHT + BLAST then
      local x, y = at(1)
      local burst = (t - shell.start - FLIGHT) / BLAST
      for i = 1, 7 do
        local angle = i * 2 * math.pi / 7
        elements[#elements + 1] = { type = "circle", action = "fill", radius = 3 * (1 - burst) + 0.5,
          center = { x = x + math.cos(angle) * 18 * burst, y = y + math.sin(angle) * 14 * burst },
          fillColor = color(hex, 1 - burst) }
      end
    end
  end
  if #elements > 0 then show.stage:replaceElements(elements) end
end

local function raise(canvas, above)
  canvas:level(hs.canvas.windowLevels.screenSaver + above)
  canvas:clickActivating(false)
  canvas:show()
  return canvas
end

local function openShow()
  show = { shells = {}, label = findLabel() }
  local frame = app.hsWindow:frame()
  local spot = show.label and get(show.label, "AXFrame") or get(field, "AXFrame") or frame
  if M.canSnapshot() then
    local picture = app.hsWindow:snapshot()
    if picture then
      show.cover = hs.canvas.new(frame)
      show.cover:replaceElements({ { type = "image", image = picture, imageScaling = "scaleToFit",
        frame = { x = 0, y = 0, w = frame.w, h = frame.h } } })
      raise(show.cover, 0)
    end
  end
  local anchorX = show.label and spot.x + spot.w / 2 or spot.x + spot.w - 110
  show.stage = raise(hs.canvas.new({ x = anchorX - (W - 110), y = spot.y + spot.h / 2 - H + 18, w = W, h = H }), 1)
end

local function closeShow()
  if not show then return end
  if show.cover then show.cover:delete() end
  if show.stage then show.stage:delete() end
  show = nil
end

local function fire(sign, level)
  show.level = level
  show.shells[#show.shells + 1] = { sign = sign, start = now(), reach = sign > 0 and math.random(65, 95)
    or math.random(110, 160), peak = math.random(60, 85) }
end

-- Scripts: coroutines that press keys and wait for the app to follow --------

local function wait(condition, timeout)
  local stopAt = now() + timeout
  while true do
    local result = { condition() }
    if result[1] then return table.unpack(result) end
    if now() >= stopAt then return nil end
    coroutine.yield()
  end
end

local function step()
  while ladder and ladder.done < taps - 1 do
    ladder.done = ladder.done + 1
    if not ladder.levels[ladder.index + ladder.sign] then ladder.sign = -ladder.sign end
    ladder.index = ladder.index + ladder.sign
    fire(ladder.sign, ladder.levels[ladder.index])
  end
end

--- Open the menu and read it. Leaves it open.
local function openMenu()
  if not show.label then error("can't find the effort button", 0) end
  local current = levelOf(show.label)
  press(app.mods, app.key)
  local items, ticked = wait(function() return findMenu(app.window) end, 1.5)
  if not items then error("can't read the effort menu", 0) end
  return items, ticked or current
end

--- Esc also stops a running reply, so only press it with the menu open.
local function closeMenu()
  if wait(function() return not findMenu(app.window) end, 0.25) then return end
  press({}, "escape")
  wait(function() return not findMenu(app.window) end, 0.5)
end

local function choose(items, level, current)
  if level ~= current then
    if not items[level]:performAction("AXPress") then error("couldn't pick " .. level, 0) end
  end
  closeMenu()
  field:setAttributeValue("AXFocused", true)
  local settled = wait(function()
    if levelOf(show.label) ~= level then show.label = findLabel() or show.label end
    return levelOf(show.label) == level
  end, 1.0)
  if not settled then error("couldn't confirm " .. level, 0) end
end

local function send(word)
  if word then
    press({ "cmd" }, "down") -- to the end of the draft
    for character in (" " .. word):gmatch(".") do press({}, character == " " and "space" or character) end
    wait(function() return false end, 0.08)
  end
  press({}, "return")
end

local function mashScript()
  openShow()
  local items, current = openMenu()
  local levels = {}
  for _, level in ipairs(ORDER) do
    if items[level] then levels[#levels + 1] = level end
  end
  local boost, baseline = boosts[app.name], current
  if boost and boost.level == current and items[boost.baseline] then baseline = boost.baseline end
  local top = levels[#levels]
  if app.ultrathink and M.ultrathink then levels[#levels + 1] = "ultrathink" end
  ladder = { levels = levels, sign = 1, done = 0 }
  for i, level in ipairs(levels) do
    if level == baseline then ladder.index = i end
  end
  if not ladder.index then error("don't know the level " .. tostring(baseline), 0) end
  show.baseline, show.level = baseline, baseline
  deadline = now() + M.settle
  wait(function()
    step()
    return state == "cancelling" or now() >= deadline
  end, 60)
  deadline = nil
  if state == "cancelling" then
    choose(items, current, current)
    return
  end
  state = "switching"
  local picked = ladder.levels[ladder.index]
  local real = picked == "ultrathink" and top or picked
  choose(items, real, current)
  boosts[app.name] = not M.sticky and real ~= baseline and { level = real, baseline = baseline } or nil
  send(picked == "ultrathink" and picked or nil)
  wait(function()
    local last = show.shells[#show.shells]
    return not last or now() > last.start + FLIGHT + BLAST
  end, 1)
end

--- A single Enter: go back to the normal level first if one is on loan.
local function sendScript()
  local boost = boosts[app.name]
  if boost then
    boosts[app.name] = nil
    show = { shells = {}, label = findLabel() }
    if show.label and levelOf(show.label) == boost.level then
      openShow()
      boosts[app.name] = boost -- still on loan if this fails
      local items, current = openMenu()
      choose(items, items[boost.baseline] and boost.baseline or current, current)
      boosts[app.name] = nil
    end
  end
  send()
end

local function finish()
  closeShow()
  state, job, ladder, deadline = "idle", nil, nil, nil
  if ticker then ticker:stop() end
  ticker = nil
  local waiting = queue
  queue = {}
  for _, e in ipairs(waiting) do replay(e) end
end

local function run(script)
  job = coroutine.create(script)
  local noteUntil
  ticker = hs.timer.doEvery(1 / 60, function()
    if noteUntil then
      if now() >= noteUntil then return finish() end
    else
      local ok, problem = coroutine.resume(job)
      if not ok then
        -- Nothing is sent. Say why and leave the draft where it is.
        pcall(report, tostring(problem))
        if not (show and show.stage) then return finish() end
        if show.cover then show.cover:delete() end
        show.cover, show.note, deadline, state, noteUntil = nil, "mash: " .. problem, nil, "switching", now() + 2.5
      elseif coroutine.status(job) == "dead" then
        return finish()
      end
    end
    if show and show.stage then pcall(draw) end
  end)
end

-- Listening ----------------------------------------------------------------

--- Are we in the message box of an app we know?
local function look()
  local front = hs.application.frontmostApplication()
  local kind = front and APPS[front:bundleID()]
  if not kind then return false end
  local root = ax.applicationElement(front)
  local focus = root and get(root, "AXFocusedUIElement")
  if not focus or get(focus, "AXRole") ~= "AXTextArea" then return false end
  local draft = get(focus, "AXValue")
  if type(draft) == "string" and draft:sub(1, 1) == "/" then return false end
  isBlank = type(draft) == "string" and not draft:find("%S")
  local window = front:focusedWindow()
  if not window then return false end
  field = focus
  app = { name = kind.name, mods = kind.mods, key = kind.key, ultrathink = kind.ultrathink,
    hsWindow = window, window = ax.windowElement(window),
    version = hs.application.infoForBundleID and (hs.application.infoForBundleID(front:bundleID()) or {})
      .CFBundleShortVersionString }
  return true
end

local function release()
  if wake then wake:stop() end
  wake, state = nil, "switching"
  run(sendScript)
end

function M.onKey(e)
  if e:getProperty(properties.eventSourceUserData) == MARK then return false end
  local code, flags = e:getKeyCode(), e:getFlags()
  local plain = not (flags.cmd or flags.alt or flags.ctrl or flags.shift)
  local isEnter = plain and (code == ENTER or code == KEYPAD_ENTER)
  local repeating = e:getProperty(properties.keyboardEventAutorepeat) ~= 0
  local isSameBurst = burst and isEnter and (state ~= "idle" or now() - lastEnter < M.settle)
  if isEnter then lastEnter = now() end
  burst = isSameBurst
  if state == "idle" then
    if isSameBurst then return true end
    if not isEnter or repeating or not look() then return false end
    state, taps = "held", 1
    wake = hs.timer.doAfter(M.hold, release)
  elseif isEnter and repeating then
    return true
  elseif state == "held" then
    if isEnter and isBlank then
      return true
    elseif isEnter then
      burst = true
      wake:stop()
      wake, state, taps = nil, "mashing", 2
      run(mashScript)
    else
      queue[#queue + 1] = e:copy()
      release()
    end
  elseif state == "mashing" and isEnter then
    taps = taps + 1
    if deadline then deadline = now() + M.settle end
  elseif state == "mashing" and code == ESC then
    state = "cancelling"
  elseif not isEnter then
    queue[#queue + 1] = e:copy()
    if deadline then deadline = now() end
  end
  return true
end

-- Setup --------------------------------------------------------------------

function M.canSnapshot()
  return not hs.screenRecordingState or hs.screenRecordingState()
end

--- Electron apps only describe their windows to Accessibility when asked.
local function wakeUp(running)
  if running and APPS[running:bundleID()] then
    local root = ax.applicationElement(running)
    if root then pcall(function() root:setAttributeValue("AXManualAccessibility", true) end) end
  end
end

function M.start()
  hs.accessibilityState(true)
  if hs.screenRecordingState then hs.screenRecordingState(true) end
  M.tap = hs.eventtap.new({ down }, function(e)
    local ok, swallow = pcall(M.onKey, e)
    if not ok then print("mash: " .. tostring(swallow)) end
    return ok and swallow
  end):start()
  for id in pairs(APPS) do
    for _, running in ipairs(hs.application.applicationsForBundleID(id)) do wakeUp(running) end
  end
  M.watcher = hs.application.watcher.new(function(_, what, running)
    if what == hs.application.watcher.activated or what == hs.application.watcher.launched then wakeUp(running) end
  end):start()
  M.guard = hs.timer.doEvery(5, function() -- macOS switches off taps it finds slow
    if M.on ~= false and not M.tap:isEnabled() then M.tap:start() end
  end)
  M.menu = hs.menubar.new()
  M.menu:setTitle("⏎+1")
  M.menu:setMenu(function()
    local on = M.on ~= false
    return {
      { title = "mash is " .. (on and "on" or "off"), checked = on, fn = function()
        M.on = not on
        if M.on then M.tap:start() else M.tap:stop() end
      end },
      { title = "Copy report", fn = function() hs.pasteboard.setContents(lastReport) end },
    }
  end)
  return M
end

return M
