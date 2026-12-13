import React, { useEffect, useState } from 'react';
import { GameCanvasView } from './components/GameCanvasView';
import { HeroesScreen } from './components/HeroesScreen';
import { HomeScreen } from './components/HomeScreen';
import { MissionSelectScreen } from './components/MissionSelectScreen';
import { SettingsModal } from './components/SettingsModal';
import { UpgradesScreen } from './components/UpgradesScreen';
import { soundEngine } from './game/audio';
import { MISSIONS } from './game/data';
import {
  applyXpAndRewards,
  createDefaultSave,
  getSkillActionCost,
  getStatUpgradeCost,
  loadSaveData,
  persistSaveData,
} from './game/storage';
import {
  GameSettings,
  HeroDefinition,
  HeroId,
  MissionDefinition,
  SaveData,
  ScreenId,
  SkillId,
  UpgradeStatId,
} from './game/types';

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<ScreenId>('HOME');
  const [activeMission, setActiveMission] = useState<MissionDefinition>(MISSIONS[0]);
  const [showBattleSettings, setShowBattleSettings] = useState(false);

  useEffect(() => {
    soundEngine.setVolumes(save.settings.soundVolume, save.settings.musicVolume);
    persistSaveData(save);
  }, [save]);

  const handleSelectMission = (mission: MissionDefinition) => {
    setActiveMission(mission);
    setShowBattleSettings(false);
    setScreen('PLAYING');
  };

  const handleMissionComplete = (result: {
    victory: boolean;
    coinsEarned: number;
    xpEarned: number;
    kills: number;
  }) => {
    setSave((prev) => {
      const { nextSave } = applyXpAndRewards(
        prev,
        result.xpEarned,
        result.coinsEarned,
        result.victory ? activeMission.id : undefined
      );
      return nextSave;
    });
  };

  const handleNextMission = () => {
    const next = MISSIONS.find((m) => m.id === activeMission.id + 1);
    if (next) {
      setActiveMission(next);
    } else {
      setScreen('MISSIONS');
    }
  };

  const handleSelectHero = (heroId: HeroId) => {
    setSave((prev) => ({ ...prev, selectedHero: heroId }));
  };

  const handleUnlockHero = (hero: HeroDefinition) => {
    setSave((prev) => {
      if (prev.coins < hero.unlockCost || prev.unlockedHeroes.includes(hero.id)) {
        return prev;
      }
      return {
        ...prev,
        coins: prev.coins - hero.unlockCost,
        unlockedHeroes: [...prev.unlockedHeroes, hero.id],
        selectedHero: hero.id,
      };
    });
  };

  const handleUpgradeStat = (statId: UpgradeStatId) => {
    setSave((prev) => {
      const lvl = prev.statUpgrades[statId] ?? 0;
      const cost = getStatUpgradeCost(statId, lvl);
      if (prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        statUpgrades: {
          ...prev.statUpgrades,
          [statId]: lvl + 1,
        },
      };
    });
  };

  const handleUpgradeSkill = (skillId: SkillId) => {
    setSave((prev) => {
      const rank = prev.skillRanks[skillId] ?? 0;
      const cost = getSkillActionCost(skillId, rank);
      if (prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        skillRanks: {
          ...prev.skillRanks,
          [skillId]: rank + 1,
        },
      };
    });
  };

  const handleUpdateSettings = (settings: GameSettings) => {
    setSave((prev) => ({ ...prev, settings }));
  };

  const handleResetSave = () => {
    const fresh = createDefaultSave();
    setSave(fresh);
  };

  return (
    <main className="h-screen w-screen overflow-hidden bg-[#08090d]">
      {screen === 'HOME' && (
        <HomeScreen
          save={save}
          onPlay={() => setScreen('MISSIONS')}
          onHeroes={() => setScreen('HEROES')}
          onMissions={() => setScreen('MISSIONS')}
          onUpgrades={() => setScreen('UPGRADES')}
          onSettings={() => setScreen('SETTINGS')}
        />
      )}

      {screen === 'MISSIONS' && (
        <MissionSelectScreen
          save={save}
          onSelectMission={handleSelectMission}
          onBack={() => setScreen('HOME')}
        />
      )}

      {screen === 'HEROES' && (
        <HeroesScreen
          save={save}
          onSelectHero={handleSelectHero}
          onUnlockHero={handleUnlockHero}
          onBack={() => setScreen('HOME')}
        />
      )}

      {screen === 'UPGRADES' && (
        <UpgradesScreen
          save={save}
          onUpgradeStat={handleUpgradeStat}
          onUpgradeSkill={handleUpgradeSkill}
          onSelectHero={handleSelectHero}
          onUnlockHero={handleUnlockHero}
          onBack={() => setScreen('HOME')}
        />
      )}

      {screen === 'SETTINGS' && (
        <SettingsModal
          settings={save.settings}
          onUpdateSettings={handleUpdateSettings}
          onResetSave={handleResetSave}
          onClose={() => setScreen('HOME')}
        />
      )}

      {screen === 'PLAYING' && (
        <>
          <GameCanvasView
            key={activeMission.id}
            mission={activeMission}
            save={save}
            onMissionComplete={handleMissionComplete}
            onNextMission={handleNextMission}
            onOpenSettings={() => setShowBattleSettings(true)}
            onOpenUpgrades={() => setScreen('UPGRADES')}
            onExitToMenu={() => setScreen('HOME')}
            hasNextMission={activeMission.id < MISSIONS.length}
          />

          {showBattleSettings && (
            <SettingsModal
              isOverlay
              settings={save.settings}
              onUpdateSettings={handleUpdateSettings}
              onResetSave={handleResetSave}
              onClose={() => setShowBattleSettings(false)}
            />
          )}
        </>
      )}
    </main>
  );
}
