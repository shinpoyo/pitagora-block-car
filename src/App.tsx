import React, { useEffect, useRef, useState } from 'react';
import {
  BuilderToolType,
  CarBodyType,
  CarConfig,
  CarPaintType,
  CourseHudTelemetry,
  CourseRunState,
  DriverType,
  GachaReward,
  GachaRewardId,
  GadgetType,
  ScreenMode,
  SlotPartType,
  WheelType
} from './types/game';
import { SANDBOX_PRESETS, SANDBOX_STAGE, STAGES } from './data/stages';
import { CourseEngine } from './engine/courseEngine';
import { GarageSceneEngine } from './engine/garageScene';
import { soundEngine } from './audio/soundEngine';
import {
  getNextLockedReward,
  isDriverUnlocked,
  isPaintUnlocked,
  loadActiveSandboxBank,
  loadCarConfig,
  loadClearedStages,
  loadSandboxBanks,
  loadUnlockedRewards,
  SandboxBanks,
  saveActiveSandboxBank,
  saveCarConfig,
  saveClearedStages,
  saveSandboxBanks,
  saveUnlockedRewards
} from './utils/storage';
import {
  IconBack,
  IconCarBody,
  IconCheck,
  IconDice,
  IconDriver,
  IconGachaCapsule,
  IconGadget,
  IconGarage,
  IconHome,
  IconLock,
  IconMap,
  IconPaint,
  IconPlay,
  IconRewind,
  IconSandbox,
  IconSlotPart,
  IconSound,
  IconStar,
  IconTrash,
  IconWheel
} from './components/Icons';

const CAR_BODIES: CarBodyType[] = ['fire', 'police', 'racer', 'shinkansen', 'dump'];
const WHEELS: WheelType[] = ['normal', 'big', 'crawler', 'mix'];
const GADGETS: GadgetType[] = ['rocket', 'blade', 'ladder', 'propeller'];
const DRIVERS: DriverType[] = ['dino', 'bear', 'robot', 'hero', 'panda', 'bunny', 'giraffe'];
const PAINTS: CarPaintType[] = ['default', 'gold', 'rainbow', 'pink'];

const BUILDER_TOOLS: BuilderToolType[] = [
  'bridge',
  'ramp',
  'slope_down',
  'elevator',
  'spring',
  'seesaw',
  'windmill',
  'booster',
  'domino',
  'tower',
  'xylophone',
  'eraser'
];

const STAGE_CARD_COLORS = ['p-green', 'p-blue', 'p-orange', 'p-red', 'p-yellow', 'p-purple'];

type GarageTab = 'body' | 'wheel' | 'gadget' | 'driver' | 'paint';

const LOGO_TILES: [string, string][] = [
  ['ピ', 'lt-r'],
  ['タ', 'lt-o'],
  ['ゴ', 'lt-y'],
  ['ラ', 'lt-g'],
  ['ブ', 'lt-b'],
  ['ロ', 'lt-p'],
  ['ッ', 'lt-r'],
  ['ク', 'lt-o'],
  ['カ', 'lt-g'],
  ['ー', 'lt-b']
];

export const App: React.FC = () => {
  const [screen, setScreen] = useState<ScreenMode>('title');
  const [stageIdx, setStageIdx] = useState(0);
  const [isSandboxMode, setIsSandboxMode] = useState(false);
  const [clearedStages, setClearedStages] = useState<Record<number, boolean>>(loadClearedStages);
  const [carConfig, setCarConfig] = useState<CarConfig>(loadCarConfig);
  const [unlockedRewards, setUnlockedRewards] = useState<GachaRewardId[]>(loadUnlockedRewards);
  const [pendingGacha, setPendingGacha] = useState<GachaReward | null>(null);
  const [gachaPhase, setGachaPhase] = useState<'closed' | 'shaking' | 'opened'>('closed');

  const [selectedTool, setSelectedTool] = useState<BuilderToolType>('bridge');
  const [placedSlots, setPlacedSlots] = useState<Record<string, SlotPartType | null>>({});
  const [sandboxBanks, setSandboxBanks] = useState<SandboxBanks>(loadSandboxBanks);
  const [activeSandboxBank, setActiveSandboxBank] = useState<0 | 1 | 2>(loadActiveSandboxBank);
  const [presetIdx, setPresetIdx] = useState(0);
  const [runState, setRunState] = useState<CourseRunState>('editing');
  const [showGoalUi, setShowGoalUi] = useState(false);
  const [hudTelemetry, setHudTelemetry] = useState<CourseHudTelemetry | null>(null);
  const [showStageMap, setShowStageMap] = useState(false);
  const [garageTab, setGarageTab] = useState<GarageTab>('body');
  const [muted, setMuted] = useState(false);

  const courseHostRef = useRef<HTMLDivElement | null>(null);
  const courseEngineRef = useRef<CourseEngine | null>(null);
  const minimapRef = useRef<HTMLDivElement | null>(null);
  const minimapDraggingRef = useRef(false);
  const garageHostRef = useRef<HTMLDivElement | null>(null);
  const garageEngineRef = useRef<GarageSceneEngine | null>(null);
  const activeSandboxBankRef = useRef<0 | 1 | 2>(activeSandboxBank);
  const unlockedRewardsRef = useRef<GachaRewardId[]>(unlockedRewards);

  activeSandboxBankRef.current = activeSandboxBank;
  unlockedRewardsRef.current = unlockedRewards;

  const activeStage = isSandboxMode ? SANDBOX_STAGE : STAGES[stageIdx];

  // Auto-save custom car whenever changed!
  useEffect(() => {
    saveCarConfig(carConfig);
  }, [carConfig]);

  // Auto-save cleared stars whenever updated!
  useEffect(() => {
    saveClearedStages(clearedStages);
  }, [clearedStages]);

  // Auto-save unlocked Gacha rewards!
  useEffect(() => {
    saveUnlockedRewards(unlockedRewards);
  }, [unlockedRewards]);

  // Mount / Unmount 3D Course Engine
  useEffect(() => {
    if (screen !== 'course' || !courseHostRef.current) return;

    const stageToLoad = isSandboxMode ? SANDBOX_STAGE : STAGES[stageIdx];
    const initialSlots = isSandboxMode ? sandboxBanks[activeSandboxBankRef.current] : undefined;
    const defaultTool: BuilderToolType =
      (!isSandboxMode && stageToLoad.slots.find((s) => s.recommended)?.recommended) || selectedTool;
    setSelectedTool(defaultTool);
    setPendingGacha(null);
    setGachaPhase('closed');

    const engine = new CourseEngine(
      courseHostRef.current,
      stageToLoad,
      carConfig,
      {
        onRunStateChange: (next) => {
          setRunState(next);
          if (next !== 'goal') {
            setShowGoalUi(false);
            setPendingGacha(null);
            setGachaPhase('closed');
          }
        },
        onSlotsChange: (slots) => {
          setPlacedSlots(slots);
          if (isSandboxMode) {
            const bankIdx = activeSandboxBankRef.current;
            setSandboxBanks((prev) => {
              const next: SandboxBanks = [{ ...prev[0] }, { ...prev[1] }, { ...prev[2] }];
              next[bankIdx] = { ...slots };
              saveSandboxBanks(next);
              return next;
            });
          }
        },
        onGoalReached: (id) => {
          setClearedStages((prev) => ({ ...prev, [id]: true }));
          const nextReward = getNextLockedReward(unlockedRewardsRef.current);
          if (nextReward) {
            setPendingGacha(nextReward);
            setGachaPhase('closed');
          }
        },
        onGoalUiReady: () => {
          setShowGoalUi(true);
        },
        onHudUpdate: (telemetry) => {
          setHudTelemetry(telemetry);
        }
      },
      initialSlots
    );
    engine.setSelectedTool(defaultTool);
    courseEngineRef.current = engine;

    return () => {
      engine.dispose();
      courseEngineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, stageIdx, isSandboxMode]);

  // Sync CarConfig into CourseEngine if updated
  useEffect(() => {
    courseEngineRef.current?.setCarConfig(carConfig);
  }, [carConfig]);

  // Mount / Unmount 3D Garage Engine
  useEffect(() => {
    if (screen !== 'garage' || !garageHostRef.current) return;

    const engine = new GarageSceneEngine(garageHostRef.current, carConfig);
    garageEngineRef.current = engine;

    return () => {
      engine.dispose();
      garageEngineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // Unlock Web Audio on first touch/click anywhere (critical for iOS Safari / Android Chrome!)
  useEffect(() => {
    const unlock = () => soundEngine.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
  }, []);

  // Keyboard shortcuts for PC & TV big-screen parent-child play!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        soundEngine.unlock();
        if (screen === 'title') {
          soundEngine.playLaunch();
          setIsSandboxMode(false);
          setScreen('course');
        } else if (screen === 'course') {
          if (showStageMap) {
            setShowStageMap(false);
            return;
          }
          if (runState === 'goal') {
            if (isSandboxMode) {
              courseEngineRef.current?.rewind();
            } else {
              handleNextStage();
            }
          } else if (runState === 'editing') {
            courseEngineRef.current?.launch();
          } else if (runState === 'running') {
            courseEngineRef.current?.rewind();
          }
        } else if (screen === 'garage') {
          soundEngine.playSnap(4);
          setScreen('course');
        }
      } else if (e.key === 'r' || e.key === 'R') {
        if (screen === 'course') {
          courseEngineRef.current?.rewind();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, runState, showStageMap, stageIdx, isSandboxMode]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) soundEngine.playSnap(2);
  };

  const updateCar = (patch: Partial<CarConfig>) => {
    soundEngine.unlock();
    soundEngine.playSnap(Math.floor(Math.random() * 5));
    setCarConfig((prev) => {
      const next = { ...prev, ...patch };
      garageEngineRef.current?.setCarConfig(next, true);
      return next;
    });
  };

  const randomizeCar = () => {
    soundEngine.unlock();
    soundEngine.playLaunch();
    const availDrivers = DRIVERS.filter((d) => isDriverUnlocked(d, unlockedRewards));
    const availPaints = PAINTS.filter((p) => isPaintUnlocked(p, unlockedRewards));
    const next: CarConfig = {
      body: CAR_BODIES[Math.floor(Math.random() * CAR_BODIES.length)],
      wheel: WHEELS[Math.floor(Math.random() * WHEELS.length)],
      gadget: GADGETS[Math.floor(Math.random() * GADGETS.length)],
      driver: availDrivers[Math.floor(Math.random() * availDrivers.length)],
      paint: availPaints[Math.floor(Math.random() * availPaints.length)]
    };
    setCarConfig(next);
    garageEngineRef.current?.setCarConfig(next, true);
  };

  const handleSwitchSandboxBank = (bankIdx: 0 | 1 | 2, e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    soundEngine.unlock();
    if (bankIdx === activeSandboxBank) {
      soundEngine.playSnap(bankIdx);
      return;
    }
    activeSandboxBankRef.current = bankIdx;
    setActiveSandboxBank(bankIdx);
    saveActiveSandboxBank(bankIdx);
    courseEngineRef.current?.applySlotLayout(sandboxBanks[bankIdx]);
  };

  const handleOpenGachaCapsule = () => {
    if (!pendingGacha || gachaPhase !== 'closed') return;
    soundEngine.unlock();
    soundEngine.playGachaShake();
    setGachaPhase('shaking');
    window.setTimeout(() => {
      soundEngine.playGachaOpen();
      setUnlockedRewards((prev) =>
        prev.includes(pendingGacha.id) ? prev : [...prev, pendingGacha.id]
      );
      setGachaPhase('opened');
    }, 480);
  };

  const handleEquipGachaReward = () => {
    if (!pendingGacha) return;
    soundEngine.unlock();
    soundEngine.playSnap(4);
    if (pendingGacha.kind === 'driver' && pendingGacha.driver) {
      setCarConfig((prev) => ({ ...prev, driver: pendingGacha.driver! }));
    } else if (pendingGacha.kind === 'paint' && pendingGacha.paint) {
      setCarConfig((prev) => ({ ...prev, paint: pendingGacha.paint! }));
    }
    setPendingGacha(null);
    setGachaPhase('closed');
  };

  const handleSelectTool = (tool: BuilderToolType, e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    soundEngine.unlock();
    setSelectedTool(tool);
    courseEngineRef.current?.quickSelectOrPlace(tool);
    if (isSandboxMode || tool === 'eraser') {
      soundEngine.playSnap(BUILDER_TOOLS.indexOf(tool));
    }
  };

  const handleRandomSandboxCourse = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    soundEngine.unlock();
    const nextIdx = (presetIdx + 1) % SANDBOX_PRESETS.length;
    setPresetIdx(nextIdx);
    courseEngineRef.current?.applySlotLayout(SANDBOX_PRESETS[nextIdx]);
  };

  const handleClearSandbox = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    soundEngine.unlock();
    courseEngineRef.current?.clearAllSlots();
  };

  const scrubMinimap = (clientX: number) => {
    const el = minimapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const norm = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    courseEngineRef.current?.setPanNormalized(norm);
  };

  const handleNextStage = () => {
    soundEngine.unlock();
    soundEngine.playSnap(5);
    if (stageIdx < STAGES.length - 1) {
      setIsSandboxMode(false);
      setStageIdx((prev) => prev + 1);
    } else {
      // After clearing Stage 3, reward the child by opening the Free Build Sandbox!
      setIsSandboxMode(true);
    }
  };

  const hasReadyCourse = isSandboxMode
    ? Object.values(placedSlots).some(Boolean)
    : activeStage.slots
        .filter((s) => Boolean(s.recommended))
        .every((s) => Boolean(placedSlots[s.id]));

  // ==================== 1. TITLE SCREEN ====================
  if (screen === 'title') {
    return (
      <div className="app-viewport">
        <img
          className="title-bg"
          src={`${import.meta.env.BASE_URL}art/lego3d-title-bg.jpg`}
          alt="パチッと！ピタゴラ・ブロックカー"
        />
        <div className="stage-vignette" />

        <div className="hud-top-right">
          <button className="lego-btn lego-sq p-blue" onClick={toggleMute} aria-label="おと">
            <div className="stud-pair">
              <span className="stud-dot" style={{ background: '#389dff' }} />
              <span className="stud-dot" style={{ background: '#389dff' }} />
            </div>
            <IconSound muted={muted} />
          </button>
        </div>

        <div className="title-logo-wrap">
          <div className="logo-sub-brick">★ パチッと！ ★</div>
          <div className="logo-main-plate">
            {LOGO_TILES.map(([ch, cls], i) => (
              <span key={i} className={`logo-tile ${cls}`}>
                {ch}
              </span>
            ))}
          </div>
        </div>

        {/* 3 Main Toy Buttons: Garage / Stage Play / Free Build Sandbox! */}
        <div className="title-actions">
          <button
            className="lego-btn hero-side-btn p-orange"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playSnap(2);
              setScreen('garage');
            }}
            aria-label="ガレージ"
          >
            <div className="stud-pair">
              <span className="stud-dot" style={{ background: '#ff9b30' }} />
              <span className="stud-dot" style={{ background: '#ff9b30' }} />
            </div>
            <IconGarage />
          </button>

          <button
            className="lego-btn hero-play-btn p-red"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playLaunch();
              setIsSandboxMode(false);
              setScreen('course');
            }}
            aria-label="あそぶ"
          >
            <svg width="26%" height="66%" viewBox="0 0 36 36" fill="none">
              <path
                d="M8 5.5C8 3.6 10.1 2.4 11.7 3.4L31.2 15.9C32.7 16.9 32.7 19.1 31.2 20.1L11.7 32.6C10.1 33.6 8 32.4 8 30.5V5.5Z"
                fill="#ffffff"
                stroke="#991b1b"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
            <svg width="28%" height="60%" viewBox="0 0 48 34" fill="none">
              <rect x="3" y="14" width="38" height="12" rx="4" fill="#fff3a0" />
              <rect x="11" y="6" width="20" height="10" rx="3" fill="#ffffff" />
              <circle cx="13" cy="26" r="5.2" fill="#1e293b" stroke="#ffffff" strokeWidth="2.2" />
              <circle cx="31" cy="26" r="5.2" fill="#1e293b" stroke="#ffffff" strokeWidth="2.2" />
            </svg>
          </button>

          <button
            className="lego-btn hero-side-btn p-green"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playSnap(4);
              setIsSandboxMode(true);
              setScreen('course');
            }}
            aria-label="じゆうボード"
          >
            <div className="stud-pair">
              <span className="stud-dot" style={{ background: '#3bd659' }} />
              <span className="stud-dot" style={{ background: '#3bd659' }} />
            </div>
            <IconSandbox />
          </button>
        </div>
      </div>
    );
  }

  // ==================== 2. 3D BLOCK GARAGE SCREEN ====================
  if (screen === 'garage') {
    return (
      <div className="app-viewport">
        <div className="canvas-host" ref={garageHostRef} />
        <div className="stage-vignette" />

        <div className="hud-top-left">
          <button
            className="lego-btn lego-sq p-blue"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playSnap(1);
              setScreen('course');
            }}
            aria-label="もどる"
          >
            <div className="stud-pair">
              <span className="stud-dot" style={{ background: '#389dff' }} />
              <span className="stud-dot" style={{ background: '#389dff' }} />
            </div>
            <IconBack />
          </button>
        </div>

        <div className="hud-top-right">
          <button className="lego-btn lego-sq p-purple" onClick={randomizeCar} aria-label="おまかせ">
            <div className="stud-pair">
              <span className="stud-dot" style={{ background: '#aa62ff' }} />
              <span className="stud-dot" style={{ background: '#aa62ff' }} />
            </div>
            <IconDice />
          </button>
          <button className="lego-btn lego-sq p-blue" onClick={toggleMute} aria-label="おと">
            <div className="stud-pair">
              <span className="stud-dot" style={{ background: '#389dff' }} />
              <span className="stud-dot" style={{ background: '#389dff' }} />
            </div>
            <IconSound muted={muted} />
          </button>
        </div>

        <div className="garage-left-rail">
          <button
            className={`lego-btn garage-tab-btn p-yellow ${garageTab === 'body' ? 'tab-active' : ''}`}
            onClick={() => {
              soundEngine.playSnap(0);
              setGarageTab('body');
            }}
            aria-label="しゃたい"
          >
            <IconCarBody body={carConfig.body} />
          </button>
          <button
            className={`lego-btn garage-tab-btn p-blue ${garageTab === 'wheel' ? 'tab-active' : ''}`}
            onClick={() => {
              soundEngine.playSnap(1);
              setGarageTab('wheel');
            }}
            aria-label="タイヤ"
          >
            <IconWheel wheel={carConfig.wheel} />
          </button>
          <button
            className={`lego-btn garage-tab-btn p-orange ${garageTab === 'gadget' ? 'tab-active' : ''}`}
            onClick={() => {
              soundEngine.playSnap(2);
              setGarageTab('gadget');
            }}
            aria-label="パーツ"
          >
            <IconGadget gadget={carConfig.gadget} />
          </button>
          <button
            className={`lego-btn garage-tab-btn p-green ${garageTab === 'driver' ? 'tab-active' : ''}`}
            onClick={() => {
              soundEngine.playSnap(3);
              setGarageTab('driver');
            }}
            aria-label="うんてんしゅ"
          >
            <IconDriver driver={carConfig.driver} />
          </button>
          <button
            className={`lego-btn garage-tab-btn p-purple ${garageTab === 'paint' ? 'tab-active' : ''}`}
            onClick={() => {
              soundEngine.playSnap(4);
              setGarageTab('paint');
            }}
            aria-label="いろ"
          >
            <IconPaint paint={carConfig.paint ?? 'default'} />
          </button>
        </div>

        <div className={`garage-dock ${garageTab === 'driver' ? 'garage-dock-many' : ''}`}>
          {garageTab === 'body' &&
            CAR_BODIES.map((b) => (
              <button
                key={b}
                className={`g-chip-card ${carConfig.body === b ? 'active' : ''}`}
                onClick={() => updateCar({ body: b })}
              >
                <IconCarBody body={b} />
              </button>
            ))}
          {garageTab === 'wheel' &&
            WHEELS.map((w) => (
              <button
                key={w}
                className={`g-chip-card ${carConfig.wheel === w ? 'active' : ''}`}
                onClick={() => updateCar({ wheel: w })}
              >
                <IconWheel wheel={w} />
              </button>
            ))}
          {garageTab === 'gadget' &&
            GADGETS.map((g) => (
              <button
                key={g}
                className={`g-chip-card ${carConfig.gadget === g ? 'active' : ''}`}
                onClick={() => updateCar({ gadget: g })}
              >
                <IconGadget gadget={g} />
              </button>
            ))}
          {garageTab === 'driver' &&
            DRIVERS.map((d) => {
              const unlocked = isDriverUnlocked(d, unlockedRewards);
              return (
                <button
                  key={d}
                  className={`g-chip-card ${carConfig.driver === d ? 'active' : ''} ${
                    !unlocked ? 'locked-chip' : ''
                  }`}
                  onClick={() => {
                    if (!unlocked) {
                      soundEngine.unlock();
                      soundEngine.playGachaShake();
                      return;
                    }
                    updateCar({ driver: d });
                  }}
                >
                  <IconDriver driver={d} />
                  {!unlocked && (
                    <span className="chip-lock-badge">
                      <IconLock />
                    </span>
                  )}
                </button>
              );
            })}
          {garageTab === 'paint' &&
            PAINTS.map((p) => {
              const unlocked = isPaintUnlocked(p, unlockedRewards);
              return (
                <button
                  key={p}
                  className={`g-chip-card ${(carConfig.paint ?? 'default') === p ? 'active' : ''} ${
                    !unlocked ? 'locked-chip' : ''
                  }`}
                  onClick={() => {
                    if (!unlocked) {
                      soundEngine.unlock();
                      soundEngine.playGachaShake();
                      return;
                    }
                    updateCar({ paint: p });
                  }}
                >
                  <IconPaint paint={p} />
                  {!unlocked && (
                    <span className="chip-lock-badge">
                      <IconLock />
                    </span>
                  )}
                </button>
              );
            })}
        </div>

        <button
          className={`lego-btn dome-btn garage-dome-btn p-green ${
            garageTab === 'driver' ? 'garage-dome-tall' : ''
          }`}
          onClick={() => {
            soundEngine.unlock();
            soundEngine.playLaunch();
            setScreen('course');
          }}
          aria-label="これでいく"
        >
          <IconCheck />
        </button>
      </div>
    );
  }

  // ==================== 3. 3D PYTHAGORA COURSE & FREE BUILD SANDBOX ====================
  return (
    <div className="app-viewport">
      <div className="canvas-host" ref={courseHostRef} />
      <div className="stage-vignette" />

      {/* Top Left: Map, Garage, Home */}
      <div className="hud-top-left">
        <button
          className="lego-btn lego-sq p-blue"
          onClick={(e) => {
            e.currentTarget.blur();
            soundEngine.playSnap(0);
            setShowStageMap(true);
          }}
          aria-label="ステージえらび"
        >
          <div className="stud-pair">
            <span className="stud-dot" style={{ background: '#389dff' }} />
            <span className="stud-dot" style={{ background: '#389dff' }} />
          </div>
          <IconMap />
        </button>

        <button
          className="lego-btn lego-sq p-orange"
          onClick={(e) => {
            e.currentTarget.blur();
            soundEngine.playSnap(2);
            setScreen('garage');
          }}
          aria-label="ガレージ"
        >
          <div className="stud-pair">
            <span className="stud-dot" style={{ background: '#ff9b30' }} />
            <span className="stud-dot" style={{ background: '#ff9b30' }} />
          </div>
          <IconGarage />
        </button>

        <button
          className="lego-btn lego-sq p-purple"
          onClick={(e) => {
            e.currentTarget.blur();
            soundEngine.playSnap(1);
            setScreen('title');
          }}
          aria-label="タイトル"
        >
          <div className="stud-pair">
            <span className="stud-dot" style={{ background: '#aa62ff' }} />
            <span className="stud-dot" style={{ background: '#aa62ff' }} />
          </div>
          <IconHome />
        </button>
      </div>

      {/* Top Center: Stage Stars OR Sandbox Badge */}
      <div className="hud-top-center">
        <div
          className="star-brick-bar"
          onClick={() => {
            soundEngine.playSnap(1);
            setShowStageMap(true);
          }}
        >
          {STAGES.map((st, idx) => (
            <div
              key={st.id}
              className="star-bar-item"
              style={{
                transform: !isSandboxMode && idx === stageIdx ? 'scale(1.24)' : 'scale(0.9)',
                transition: 'transform 0.15s ease'
              }}
            >
              <IconStar filled={Boolean(clearedStages[st.id])} size="20px" />
            </div>
          ))}
          <div
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '8px',
              background: isSandboxMode ? '#22c55e' : '#e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: isSandboxMode ? 'scale(1.18)' : 'scale(0.95)',
              transition: 'all 0.15s ease'
            }}
          >
            <IconSandbox />
          </div>
        </div>
      </div>

      {/* Top Right: Sandbox Random/Clear + Rewind + Sound */}
      <div className="hud-top-right">
        {isSandboxMode && runState === 'editing' && (
          <>
            <button
              className="lego-btn lego-sq p-purple"
              onClick={handleRandomSandboxCourse}
              aria-label="おまかせコース"
            >
              <div className="stud-pair">
                <span className="stud-dot" style={{ background: '#aa62ff' }} />
                <span className="stud-dot" style={{ background: '#aa62ff' }} />
              </div>
              <IconDice />
            </button>
            <button
              className="lego-btn lego-sq p-orange"
              onClick={handleClearSandbox}
              aria-label="ぜんぶけす"
            >
              <div className="stud-pair">
                <span className="stud-dot" style={{ background: '#ff9b30' }} />
                <span className="stud-dot" style={{ background: '#ff9b30' }} />
              </div>
              <IconTrash />
            </button>
          </>
        )}

        <button
          className="lego-btn lego-sq p-green"
          onClick={(e) => {
            e.currentTarget.blur();
            courseEngineRef.current?.rewind();
          }}
          aria-label="やりなおし"
        >
          <div className="stud-pair">
            <span className="stud-dot" style={{ background: '#3bd659' }} />
            <span className="stud-dot" style={{ background: '#3bd659' }} />
          </div>
          <IconRewind />
        </button>

        <button className="lego-btn lego-sq p-blue" onClick={toggleMute} aria-label="おと">
          <div className="stud-pair">
            <span className="stud-dot" style={{ background: '#389dff' }} />
            <span className="stud-dot" style={{ background: '#389dff' }} />
          </div>
          <IconSound muted={muted} />
        </button>
      </div>

      {/* Portrait Smartphone Course Minimap Bar — shows where you are looking, where slots are, and live car progress! */}
      {hudTelemetry && (
        <div
          ref={minimapRef}
          className="course-minimap"
          aria-label="コースのちず"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            minimapDraggingRef.current = true;
            scrubMinimap(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!minimapDraggingRef.current) return;
            scrubMinimap(e.clientX);
          }}
          onPointerUp={(e) => {
            minimapDraggingRef.current = false;
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              // ignore
            }
          }}
        >
          <div className="minimap-track-line" />
          {/* Current visible camera window highlight */}
          <div
            className="minimap-viewport-box"
            style={{
              width: `${Math.round(hudTelemetry.viewportSpanNorm * 88)}%`,
              left: `${Math.max(
                4,
                Math.min(
                  96 - Math.round(hudTelemetry.viewportSpanNorm * 88),
                  Math.round(6 + (hudTelemetry.panNorm - hudTelemetry.viewportSpanNorm / 2) * 88)
                )
              )}%`
            }}
          />
          {/* Course slot pips (empty vs filled!) */}
          {hudTelemetry.slots.map((s) => (
            <span
              key={s.id}
              className={`minimap-slot-dot ${
                s.filled ? 'filled' : s.recommended ? 'missing-req' : 'empty'
              } ${s.row > 0 ? 'upper' : ''}`}
              style={{ left: `${Math.round(6 + s.norm * 86)}%` }}
            />
          ))}
          {/* Live Car Dot */}
          <span
            className="minimap-car-dot"
            style={{ left: `${Math.round(6 + hudTelemetry.carNorm * 86)}%` }}
          />
          {/* Checkered Goal Flag Pip */}
          <span className="minimap-goal-flag" />
        </div>
      )}

      {/* Free Build Sandbox 3-Slot Auto-Save Bank Bar (Save & switch between 3 custom courses with 1 tap!) */}
      {isSandboxMode && runState === 'editing' && (
        <div className="sandbox-bank-bar" aria-label="じぶんコースほぞんわく">
          {([0, 1, 2] as const).map((bankIdx) => {
            const count = Object.values(sandboxBanks[bankIdx]).filter(Boolean).length;
            const dots = Math.min(5, count);
            const active = activeSandboxBank === bankIdx;
            return (
              <button
                key={bankIdx}
                className={`lego-btn sandbox-bank-btn ${active ? 'p-yellow active' : 'p-blue'}`}
                onClick={(e) => handleSwitchSandboxBank(bankIdx, e)}
                aria-label={`コース${bankIdx + 1}`}
              >
                <span className="bank-num">{bankIdx + 1}</span>
                <span className="bank-dots">
                  {Array.from({ length: 5 }).map((_, di) => (
                    <span key={di} className={`bank-dot ${di < dots ? 'on' : ''}`} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Portrait Smartphone Left / Right Camera Pan Buttons while editing */}
      {runState === 'editing' && (
        <>
          <button
            className="lego-btn pan-btn pan-btn-left p-blue"
            onClick={(e) => {
              e.currentTarget.blur();
              soundEngine.playSnap(0);
              courseEngineRef.current?.panCamera(-4.2);
            }}
            aria-label="ひだりをみる"
          >
            <IconBack />
          </button>
          <button
            className="lego-btn pan-btn pan-btn-right p-blue"
            onClick={(e) => {
              e.currentTarget.blur();
              soundEngine.playSnap(2);
              courseEngineRef.current?.panCamera(4.2);
            }}
            aria-label="みぎをみる"
          >
            <svg width="56%" height="56%" viewBox="0 0 32 32" fill="none">
              <path d="M11 7L21 16L11 25" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </>
      )}

      {/* Bottom LEGO Builder Dock (8 Contraption Parts + Eraser!) */}
      <div className={`parts-dock ${runState !== 'editing' ? 'dimmed' : ''}`}>
        {BUILDER_TOOLS.map((tool) => (
          <button
            key={tool}
            className={`part-card ${tool === 'eraser' ? 'eraser-card' : ''} ${
              selectedTool === tool ? 'selected' : ''
            }`}
            onClick={(e) => handleSelectTool(tool, e)}
            aria-label={tool}
          >
            <IconSlotPart part={tool} />
          </button>
        ))}
      </div>

      {/* Bouncy Tap-to-Action Toy Button while Running (tapping anywhere on the 3D scene ALSO works!) */}
      {runState === 'running' && (
        <button
          className="lego-btn run-action-btn p-yellow"
          onClick={(e) => {
            e.currentTarget.blur();
            courseEngineRef.current?.triggerTapAction();
          }}
          aria-label="アクション"
        >
          <IconCarBody body={carConfig.body} />
          <span className="run-action-spark">★</span>
        </button>
      )}

      {/* Bottom Right: Giant Red Launch Dome Button */}
      <button
        className={`lego-btn dome-btn p-red ${hasReadyCourse && runState === 'editing' ? 'pulse-ready' : ''}`}
        onClick={(e) => {
          e.currentTarget.blur();
          if (runState === 'running') {
            courseEngineRef.current?.rewind();
          } else if (runState !== 'rescuing') {
            courseEngineRef.current?.launch();
          }
        }}
        aria-label="はっしん"
      >
        {runState === 'running' || runState === 'rescuing' ? <IconRewind /> : <IconPlay />}
        <span className="space-key-hint">SPACE</span>
      </button>

      {/* Goal Celebration Overlay OR Interactive Toy Gacha Capsule Reward! */}
      {runState === 'goal' && showGoalUi && pendingGacha && (
        <div className="gacha-overlay">
          {gachaPhase !== 'opened' ? (
            <button
              className={`gacha-capsule-btn ${gachaPhase === 'shaking' ? 'shaking' : ''}`}
              onClick={handleOpenGachaCapsule}
              aria-label="ガチャをあける"
            >
              <div className="gacha-halo" />
              <IconGachaCapsule topColor={pendingGacha.capsuleTopColor} size="132px" />
              <span className="gacha-tap-badge">★</span>
            </button>
          ) : (
            <div className="gacha-reveal-card">
              <div className="gacha-reveal-icon">
                {pendingGacha.kind === 'driver' && pendingGacha.driver && (
                  <IconDriver driver={pendingGacha.driver} />
                )}
                {pendingGacha.kind === 'paint' && pendingGacha.paint && (
                  <IconPaint paint={pendingGacha.paint} />
                )}
              </div>
              <button
                className="lego-btn gacha-equip-btn p-green"
                onClick={handleEquipGachaReward}
                aria-label="これをつかう"
              >
                <IconCheck />
              </button>
            </div>
          )}
        </div>
      )}

      {runState === 'goal' && showGoalUi && !pendingGacha && (
        <div className="goal-overlay">
          <div className="goal-stars-row">
            <IconStar filled size="44px" />
            <IconStar filled size="56px" />
            <IconStar filled size="44px" />
          </div>
          <div className="goal-btn-row">
            <button
              className="lego-btn goal-action-btn p-green"
              onClick={() => courseEngineRef.current?.rewind()}
              aria-label="もういっかい"
            >
              <IconRewind />
            </button>
            <button
              className="lego-btn goal-action-btn p-orange"
              onClick={() => {
                soundEngine.playSnap(2);
                setScreen('garage');
              }}
              aria-label="くるまをかえる"
            >
              <IconGarage />
            </button>
            {!isSandboxMode && (
              <button
                className="lego-btn goal-action-btn p-red"
                onClick={handleNextStage}
                aria-label="つぎのステージ"
              >
                <IconPlay />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Stage & Sandbox Picker Overlay */}
      {showStageMap && (
        <div className="modal-backdrop" onClick={() => setShowStageMap(false)}>
          <div className="stage-picker-panel" onClick={(e) => e.stopPropagation()}>
            {STAGES.map((st, idx) => {
              const colorClass = STAGE_CARD_COLORS[idx % STAGE_CARD_COLORS.length];
              return (
                <button
                  key={st.id}
                  className={`lego-btn stage-card-btn ${colorClass}`}
                  onClick={() => {
                    soundEngine.playSnap(idx + 1);
                    setIsSandboxMode(false);
                    setStageIdx(idx);
                    setShowStageMap(false);
                  }}
                >
                  <span>{st.id}</span>
                  <div className="stage-card-stars">
                    <IconStar filled={Boolean(clearedStages[st.id])} size="24px" />
                  </div>
                </button>
              );
            })}
            <button
              className="lego-btn stage-card-btn p-purple"
              onClick={() => {
                soundEngine.playSnap(5);
                setIsSandboxMode(true);
                setShowStageMap(false);
              }}
              aria-label="じゆうボードカード"
            >
              <div style={{ width: '64px', height: '64px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <IconSandbox />
              </div>
              <div className="stage-card-stars">
                <IconStar filled={Boolean(clearedStages[SANDBOX_STAGE.id])} size="24px" />
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
