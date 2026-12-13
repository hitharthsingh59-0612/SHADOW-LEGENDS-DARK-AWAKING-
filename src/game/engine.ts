import { soundEngine, triggerHaptic } from './audio';
import { BOSS_ARCHETYPES, ENEMY_ARCHETYPES, HEROES } from './data';
import {
  AmbientEmber,
  DamageNumber,
  EnemyEntity,
  GROUND_Y,
  LOGICAL_HEIGHT,
  Particle,
  PlayerEntity,
  ProjectileEntity,
  RenderWorldState,
  SlashEffect,
} from './simTypes';
import { computeEffectiveHeroStats } from './storage';
import {
  BossId,
  EffectiveHeroStats,
  EnemyClass,
  GraphicsQuality,
  HudSnapshot,
  InputState,
  MissionDefinition,
  SaveData,
} from './types';

const GRAVITY = 1750;
const JUMP_VELOCITY = -690;

export class GameEngine {
  private mission: MissionDefinition;
  private save: SaveData;
  private stats: EffectiveHeroStats;
  private quality: GraphicsQuality;

  private player: PlayerEntity;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private slashes: SlashEffect[] = [];
  private particles: Particle[] = [];
  private damageNumbers: DamageNumber[] = [];
  private embers: AmbientEmber[] = [];

  private nextEnemyId = 1;
  private camX = 0;
  private userZoom = 1.0;
  private camZoom = 1.0;
  private shakeMag = 0;
  private hitstopTimer = 0;
  private ultimateDim = 0;
  private time = 0;

  private waveIndex = 0;
  private waveClearDelay = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  private comboCount = 0;
  private comboTimer = 0;
  private coinsEarned = 0;
  private xpEarned = 0;
  private kills = 0;
  private bossSlain: {
    name: string;
    title: string;
    bountyCoins: number;
    bountyXp: number;
  } | null = null;
  private status: 'playing' | 'paused' | 'victory' | 'defeat' = 'playing';
  private endDelayTimer = 0;
  private finishNotified = false;

  private onMissionEnd?: (result: {
    victory: boolean;
    coinsEarned: number;
    xpEarned: number;
    kills: number;
  }) => void;

  constructor(
    mission: MissionDefinition,
    save: SaveData,
    onMissionEnd?: (result: {
      victory: boolean;
      coinsEarned: number;
      xpEarned: number;
      kills: number;
    }) => void
  ) {
    this.mission = mission;
    this.save = save;
    this.quality = save.settings.quality;
    this.stats = computeEffectiveHeroStats(save);
    this.onMissionEnd = onMissionEnd;

    const startX = 240;
    const scarfNodes = Array.from({ length: 6 }, (_, i) => ({
      x: startX - i * 8,
      y: GROUND_Y - 56,
    }));

    this.player = {
      heroId: save.selectedHero,
      x: startX,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: true,
      coyoteTimer: 0,
      hp: this.stats.maxHp,
      maxHp: this.stats.maxHp,
      energy: this.stats.maxEnergy,
      maxEnergy: this.stats.maxEnergy,
      anim: 'idle',
      animTime: 0,
      animDuration: 0.4,
      comboStep: 0,
      comboWindow: 0,
      bufferedAttack: null,
      attackHasHit: false,
      invulnTimer: 0,
      hitFlash: 0,
      blocking: false,
      blockStartTimer: 0,
      dashCooldown: 0,
      specialCooldown: 0,
      ultimateCooldown: 0,
      ultimateTimer: 0,
      ultimateTick: 0,
      scarf: scarfNodes,
      squashX: 1,
      squashY: 1,
    };

    // Pre-allocate object pools
    for (let i = 0; i < 36; i++) {
      this.projectiles.push({
        active: false,
        fromPlayer: false,
        kind: 'orb',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 10,
        damage: 10,
        life: 0,
        maxLife: 1,
        color: '#ef4444',
        piercing: false,
        hitIds: new Set(),
      });
    }
    for (let i = 0; i < 24; i++) {
      this.slashes.push({
        active: false,
        x: 0,
        y: 0,
        facing: 1,
        startAngle: 0,
        endAngle: 1,
        radius: 60,
        thickness: 14,
        color: '#ef4444',
        glow: '#ffffff',
        life: 0,
        maxLife: 0.2,
      });
    }
    const maxParticles = this.quality === 'low' ? 70 : this.quality === 'medium' ? 130 : 200;
    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        color: '#ef4444',
        life: 0,
        maxLife: 0.4,
        gravity: 400,
      });
    }
    for (let i = 0; i < 40; i++) {
      this.damageNumbers.push({
        active: false,
        x: 0,
        y: 0,
        vy: -55,
        text: '',
        color: '#ffffff',
        scale: 1,
        life: 0,
        maxLife: 0.7,
      });
    }
    for (let i = 0; i < 36; i++) {
      this.embers.push({
        x: Math.random() * 1400,
        y: Math.random() * GROUND_Y,
        vx: 14 + Math.random() * 24,
        vy: -12 - Math.random() * 26,
        size: 1.5 + Math.random() * 2.5,
        alpha: 0.2 + Math.random() * 0.5,
      });
    }

    this.spawnWave(0);
  }

  public updateSettings(save: SaveData): void {
    this.save = save;
    this.quality = save.settings.quality;
  }

  public setUserZoom(zoom: number): void {
    this.userZoom = Math.max(0.75, Math.min(1.45, zoom));
  }

  public adjustUserZoom(delta: number): void {
    this.setUserZoom(this.userZoom + delta);
  }

  public getUserZoom(): number {
    return this.userZoom;
  }

  public setPaused(paused: boolean): void {
    if (this.status === 'victory' || this.status === 'defeat') return;
    this.status = paused ? 'paused' : 'playing';
  }

  public getStatus(): HudSnapshot['status'] {
    return this.status;
  }

  private showBanner(text: string, duration = 2.2): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private spawnWave(idx: number): void {
    const wave = this.mission.waves[idx];
    if (!wave) return;

    this.waveIndex = idx;
    const isBossWave = Boolean(wave.bossId);
    this.showBanner(
      isBossWave
        ? `BOSS APPROACHING: ${BOSS_ARCHETYPES[wave.bossId!].name.toUpperCase()}`
        : `WAVE ${idx + 1} / ${this.mission.waves.length}`,
      2.4
    );

    const diff = this.mission.difficulty;
    const spawnOffsets: number[] = [];
    let sideToggle = 0;

    for (const group of wave.enemies) {
      for (let i = 0; i < group.count; i++) {
        sideToggle += 1;
        const dir = sideToggle % 2 === 0 ? -1 : 1;
        const dist = 260 + i * 95 + Math.random() * 110;
        let sx = this.player.x + dir * dist;
        sx = Math.max(80, Math.min(this.mission.arenaWidth - 80, sx));
        spawnOffsets.push(sx);
        this.spawnEnemy(group.type, sx, diff);
      }
    }

    if (wave.bossId) {
      const bossX =
        this.player.x < this.mission.arenaWidth * 0.5
          ? Math.min(this.mission.arenaWidth - 150, this.player.x + 420)
          : Math.max(150, this.player.x - 420);
      this.spawnBoss(wave.bossId, bossX, diff);
      soundEngine.playBossRoar();
    }
  }

  private spawnEnemy(type: EnemyClass, x: number, diff: number): void {
    const arch = ENEMY_ARCHETYPES[type];
    const hp = Math.round(arch.hp * diff);
    const dmg = Math.round(arch.damage * (0.85 + diff * 0.25));
    this.enemies.push({
      id: this.nextEnemyId++,
      kind: 'enemy',
      enemyClass: type,
      name: arch.name,
      x,
      y: arch.flying ? GROUND_Y - 120 - Math.random() * 45 : GROUND_Y,
      vx: 0,
      vy: 0,
      facing: x > this.player.x ? -1 : 1,
      width: arch.width,
      height: arch.height,
      flying: arch.flying,
      canBlock: arch.canBlock,
      hp,
      maxHp: hp,
      damage: dmg,
      speed: arch.speed,
      attackRange: arch.attackRange,
      windupTime: arch.windupTime,
      attackCooldown: arch.attackCooldown,
      cooldownTimer: 0.4 + Math.random() * 0.5,
      state: 'chase',
      stateTimer: 0,
      hasHitPlayer: false,
      hitFlash: 0,
      stunTimer: 0,
      deadTimer: 0,
      phase: 1,
      maxPhases: 1,
      patternIndex: 0,
      accent: arch.accent,
      secondaryAccent: '#fca5a5',
      xpValue: Math.round(arch.xpValue * diff),
      coinValue: Math.round(arch.coinValue * (0.85 + diff * 0.2)),
      hoverOffset: Math.random() * Math.PI * 2,
    });
  }

  private spawnBoss(bossId: BossId, x: number, diff: number): void {
    const arch = BOSS_ARCHETYPES[bossId];
    const hp = Math.round(arch.hp * (0.78 + diff * 0.16));
    const dmg = Math.round(arch.damage * (0.82 + diff * 0.14));
    this.enemies.push({
      id: this.nextEnemyId++,
      kind: 'boss',
      bossId,
      name: arch.name,
      title: arch.title,
      x,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: x > this.player.x ? -1 : 1,
      width: arch.width,
      height: arch.height,
      flying: false,
      canBlock: bossId === 'vael',
      hp,
      maxHp: hp,
      damage: dmg,
      speed: arch.speed,
      attackRange: 108,
      windupTime: 0.56,
      attackCooldown: 1.25,
      cooldownTimer: 0.9,
      state: 'chase',
      stateTimer: 0,
      hasHitPlayer: false,
      hitFlash: 0,
      stunTimer: 0,
      deadTimer: 0,
      phase: 1,
      maxPhases: arch.maxPhases,
      patternIndex: 0,
      accent: arch.accent,
      secondaryAccent: arch.secondaryAccent,
      xpValue: arch.xpReward,
      coinValue: arch.coinReward,
      hoverOffset: 0,
    });
  }

  public step(rawDt: number, logicalWidth: number, input: InputState): void {
    if (this.status === 'paused') return;

    const dt = Math.min(rawDt, 0.05);
    this.time += dt;

    // Update ambient embers regardless of hitstop
    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.y < -10) {
        e.y = GROUND_Y - 4;
        e.x = Math.random() * 1400;
      }
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // Decay screen shake
    this.shakeMag *= Math.exp(-16 * dt);
    if (this.shakeMag < 0.25) this.shakeMag = 0;

    // Decay ultimate dim
    if (this.player.ultimateTimer <= 0 && this.ultimateDim > 0) {
      this.ultimateDim = Math.max(0, this.ultimateDim - dt * 2.5);
    }

    // Hitstop freeze frames for tactile impact
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.status === 'victory' || this.status === 'defeat') {
      this.updateParticlesAndNumbers(dt);
      this.updatePlayerVisualsOnly(dt);
      if (!this.finishNotified) {
        this.endDelayTimer -= dt;
        if (this.endDelayTimer <= 0) {
          this.finishNotified = true;
          this.onMissionEnd?.({
            victory: this.status === 'victory',
            coinsEarned: this.coinsEarned,
            xpEarned: this.xpEarned,
            kills: this.kills,
          });
        }
      }
      return;
    }

    // Combo timer decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Update player
    this.updatePlayer(dt, input);

    // Update enemies & bosses
    this.updateEnemies(dt);

    // Update projectiles
    this.updateProjectiles(dt);

    // Update FX pools
    this.updateParticlesAndNumbers(dt);

    // Check wave completion
    const aliveCount = this.enemies.filter((e) => e.state !== 'dead').length;
    if (aliveCount === 0 && this.enemies.length === 0) {
      if (this.waveIndex + 1 < this.mission.waves.length) {
        this.waveClearDelay += dt;
        if (this.waveClearDelay >= 1.15) {
          this.waveClearDelay = 0;
          this.spawnWave(this.waveIndex + 1);
        }
      } else {
        // Mission Victory!
        this.status = 'victory';
        this.player.anim = 'victory';
        this.player.animTime = 0;
        this.player.animDuration = 2.0;
        this.coinsEarned += this.mission.rewardCoins;
        this.xpEarned += this.mission.rewardXp;
        this.endDelayTimer = 1.45;
        this.showBanner('VICTORY!', 3.0);
        soundEngine.playVictory();
      }
    }

    // CAMERA SYSTEM: Strictly follows player.x horizontally (NEVER joystick touch coords!)
    const hasBoss = this.enemies.some((e) => e.kind === 'boss' && e.state !== 'dead');
    const autoZoomMod = this.player.ultimateTimer > 0 ? 1.07 : hasBoss ? 0.92 : 1.0;
    const targetZoom = Math.max(0.7, Math.min(1.5, this.userZoom * autoZoomMod));
    this.camZoom += (targetZoom - this.camZoom) * (1 - Math.exp(-7 * dt));

    const visibleWorldWidth = logicalWidth / this.camZoom;
    const desiredCamX = Math.max(
      0,
      Math.min(
        Math.max(0, this.mission.arenaWidth - visibleWorldWidth),
        this.player.x - visibleWorldWidth * 0.42
      )
    );
    this.camX += (desiredCamX - this.camX) * (1 - Math.exp(-8.5 * dt));
  }

  private updatePlayerVisualsOnly(dt: number): void {
    this.player.animTime += dt;
    this.updateScarf(dt);
  }

  private updatePlayer(dt: number, input: InputState): void {
    const p = this.player;
    const hero = HEROES[p.heroId];

    // Timers
    p.energy = Math.min(p.maxEnergy, p.energy + this.stats.energyRegen * dt);
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.comboWindow > 0) p.comboWindow -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.specialCooldown > 0) p.specialCooldown -= dt;
    if (p.ultimateCooldown > 0) p.ultimateCooldown -= dt;
    if (p.blockStartTimer > 0) p.blockStartTimer -= dt;

    p.squashX += (1 - p.squashX) * Math.min(1, dt * 16);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 16);

    // Check Ultimate continuous storm
    if (p.ultimateTimer > 0) {
      p.ultimateTimer -= dt;
      p.ultimateTick -= dt;
      this.ultimateDim = Math.min(1, this.ultimateDim + dt * 5);
      p.invulnTimer = 0.25;
      p.vx = input.moveX * this.stats.moveSpeed * 0.45;
      p.vy = 0;

      if (p.ultimateTick <= 0) {
        p.ultimateTick = 0.14;
        const ultRank = this.save.skillRanks.void_tempest || 1;
        const ultDmg = Math.round(this.stats.attackDamage * (0.72 + ultRank * 0.16));
        const angle = Math.random() * Math.PI * 2;
        this.spawnSlash(
          p.x + (Math.random() - 0.5) * 90,
          p.y - 45 + (Math.random() - 0.5) * 40,
          Math.random() > 0.5 ? 1 : -1,
          angle - 1.2,
          angle + 1.2,
          125 + ultRank * 10,
          18,
          hero.accentColor,
          '#ffffff'
        );
        soundEngine.playSwing(true);
        this.hitEnemiesInRadius(p.x, p.y - 40, 210 + ultRank * 18, ultDmg, true, 160, 0.35);
        this.shakeMag = Math.max(this.shakeMag, 8);
      }

      if (p.ultimateTimer <= 0) {
        p.anim = 'idle';
        p.animTime = 0;
      }
      this.applyPhysics(dt);
      this.updateScarf(dt);
      return;
    }

    const inAttackAnim =
      p.anim === 'attack1' ||
      p.anim === 'attack2' ||
      p.anim === 'attack3' ||
      p.anim === 'heavy' ||
      p.anim === 'air_attack' ||
      p.anim === 'special';

    // Handle Ultimate activation
    if (input.ultimateJustPressed && p.ultimateCooldown <= 0 && p.energy >= 70 && p.anim !== 'hurt') {
      p.energy -= 70;
      p.ultimateCooldown = 10.0;
      p.ultimateTimer = 0.92;
      p.ultimateTick = 0.01;
      p.anim = 'ultimate';
      p.animTime = 0;
      p.animDuration = 0.92;
      p.invulnTimer = 1.05;
      this.hitstopTimer = 0.06;
      this.shakeMag = 14;
      soundEngine.playUltimate();
      triggerHaptic(this.save.settings.vibration, 45);
      this.showBanner(hero.ultimateName.toUpperCase(), 1.3);
      return;
    }

    // Handle Special activation
    if (input.specialJustPressed && p.specialCooldown <= 0 && p.energy >= 25 && p.anim !== 'hurt') {
      const rank = this.save.skillRanks.eclipse_wave || 1;
      p.energy -= 25;
      p.specialCooldown = Math.max(2.0, 3.6 - (rank - 1) * 0.3);
      p.anim = 'special';
      p.animTime = 0;
      p.animDuration = 0.34;
      p.attackHasHit = false;
      p.vx = p.facing * 240;
      p.squashX = 1.22;
      p.squashY = 0.85;
      soundEngine.playSpecial();
      triggerHaptic(this.save.settings.vibration, 25);

      // Launch piercing shadow wave projectile
      const waveDmg = Math.round(this.stats.attackDamage * (1.75 + rank * 0.28));
      this.spawnProjectile({
        fromPlayer: true,
        kind: 'wave',
        x: p.x + p.facing * 38,
        y: p.y - 46,
        vx: p.facing * 680,
        vy: 0,
        radius: 46 + rank * 4,
        damage: waveDmg,
        life: 0.85,
        color: hero.accentColor,
        piercing: true,
      });

      if (p.heroId === 'vespera') {
        // Vespera fires an extra angled shadow dagger
        this.spawnProjectile({
          fromPlayer: true,
          kind: 'dagger',
          x: p.x + p.facing * 30,
          y: p.y - 56,
          vx: p.facing * 760,
          vy: -130,
          radius: 12,
          damage: Math.round(waveDmg * 0.6),
          life: 0.6,
          color: '#e9d5ff',
          piercing: false,
        });
      }

      this.spawnSlash(p.x + p.facing * 20, p.y - 44, p.facing, -1.2, 1.2, 82, 18, hero.accentColor, '#ffffff');
      this.hitEnemiesInArc(p.x, p.y - 44, p.facing, 115, waveDmg * 0.7, true, 320);
      this.shakeMag = Math.max(this.shakeMag, 7);
    }

    // Handle Dash / Shadow Step
    const dashRank = this.save.skillRanks.shadow_dash || 0;
    if (input.dashJustPressed && p.dashCooldown <= 0 && p.anim !== 'hurt') {
      p.dashCooldown = Math.max(0.55, 1.1 - dashRank * 0.1);
      p.anim = 'dash';
      p.animTime = 0;
      p.animDuration = 0.2;
      p.invulnTimer = 0.24;
      p.vx = p.facing * 760;
      p.vy = 0;
      p.squashX = 1.3;
      p.squashY = 0.76;
      soundEngine.playSwing(false);
      this.spawnBurst(p.x, p.y - 36, hero.accentColor, 10, 200);
      if (dashRank > 0) {
        this.hitEnemiesInRadius(p.x, p.y - 40, 85, Math.round(this.stats.attackDamage * (0.5 + dashRank * 0.2)), false, 140);
      }
    }

    // Blocking check (explicit button OR holding down on joystick while grounded & not moving sideways)
    const joystickGuard = p.grounded && input.moveY > 0.68 && Math.abs(input.moveX) < 0.45;
    const wantsBlock = (input.blockHeld || joystickGuard) && p.grounded && !inAttackAnim && p.anim !== 'dash' && p.anim !== 'hurt';

    if (wantsBlock) {
      if (!p.blocking) {
        p.blocking = true;
        p.blockStartTimer = 0.24; // generous 240ms perfect parry window
      }
      p.anim = 'block';
      p.vx *= Math.exp(-18 * dt);
    } else {
      p.blocking = false;
    }

    // Coyote time for responsive jumping
    if (p.grounded) {
      p.coyoteTimer = 0.1;
    } else if (p.coyoteTimer > 0) {
      p.coyoteTimer -= dt;
    }

    // Jump input
    if (input.jumpJustPressed && p.coyoteTimer > 0 && p.anim !== 'hurt' && p.anim !== 'dash') {
      p.vy = JUMP_VELOCITY;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.anim = 'jump';
      p.animTime = 0;
      p.animDuration = 0.35;
      p.blocking = false;
      p.squashX = 0.8;
      p.squashY = 1.25;
      soundEngine.playJump();
      this.spawnBurst(p.x, GROUND_Y, '#71717a', 6, 120);
    }

    // Attack buffering & triggering
    if (input.heavyJustPressed) {
      if (!inAttackAnim && p.anim !== 'dash' && p.anim !== 'hurt') {
        this.startAttack(p.grounded ? 'heavy' : 'air_attack');
      } else if (inAttackAnim) {
        p.bufferedAttack = 'heavy';
      }
    } else if (input.attackJustPressed) {
      if (!inAttackAnim && p.anim !== 'dash' && p.anim !== 'hurt') {
        if (!p.grounded) {
          this.startAttack('air_attack');
        } else {
          const nextCombo = p.comboWindow > 0 ? ((p.comboStep % 3) + 1) as 1 | 2 | 3 : 1;
          this.startComboStep(nextCombo);
        }
      } else if (inAttackAnim && p.animTime > p.animDuration * 0.32) {
        p.bufferedAttack = 'light';
      }
    }

    // Active animation progression
    p.animTime += dt;

    if (p.anim === 'hurt') {
      p.vx *= Math.exp(-10 * dt);
      if (p.animTime >= p.animDuration) {
        p.anim = p.grounded ? 'idle' : 'fall';
      }
    } else if (p.anim === 'dash') {
      if (p.animTime >= p.animDuration) {
        p.anim = p.grounded ? 'idle' : 'fall';
        p.vx *= 0.4;
      }
    } else if (inAttackAnim) {
      // Trigger hit frame around 42% of animation
      const hitPoint = p.anim === 'heavy' ? 0.48 : 0.36;
      if (!p.attackHasHit && p.animTime >= p.animDuration * hitPoint) {
        p.attackHasHit = true;
        this.executePlayerAttackHit();
      }

      // Allow steering mid-air attack
      if (p.anim === 'air_attack') {
        p.vx = input.moveX * this.stats.moveSpeed * 0.9;
      } else {
        p.vx *= Math.exp(-12 * dt);
      }

      if (p.animTime >= p.animDuration) {
        if (p.bufferedAttack === 'heavy') {
          p.bufferedAttack = null;
          this.startAttack(p.grounded ? 'heavy' : 'air_attack');
        } else if (p.bufferedAttack === 'light') {
          p.bufferedAttack = null;
          if (!p.grounded) {
            this.startAttack('air_attack');
          } else {
            const nextStep = ((p.comboStep % 3) + 1) as 1 | 2 | 3;
            this.startComboStep(nextStep);
          }
        } else {
          p.anim = p.grounded ? 'idle' : 'fall';
          p.animTime = 0;
        }
      }
    } else if (!p.blocking) {
      // Standard Horizontal Movement from Joystick/Keyboard
      const deadzone = 0.08;
      const moveX = Math.abs(input.moveX) > deadzone ? input.moveX : 0;
      if (moveX !== 0) {
        p.facing = moveX > 0 ? 1 : -1;
        p.vx = moveX * this.stats.moveSpeed;
        if (p.grounded) {
          p.anim = 'run';
        }
      } else {
        p.vx *= Math.exp(-18 * dt);
        if (Math.abs(p.vx) < 8) p.vx = 0;
        if (p.grounded) p.anim = 'idle';
      }

      if (!p.grounded) {
        p.anim = p.vy < 0 ? 'jump' : 'fall';
        // Responsive fast-fall if pushing down on joystick while airborne
        if (input.moveY > 0.65 && p.vy > -100) {
          p.vy += GRAVITY * 0.8 * dt;
        }
      }
    }

    this.applyPhysics(dt);
    this.updateScarf(dt);
  }

  private startComboStep(step: 1 | 2 | 3): void {
    const p = this.player;
    const spd = this.stats.attackSpeedMul;
    p.comboStep = step;
    p.comboWindow = 0.55;
    p.blocking = false;
    p.attackHasHit = false;
    p.animTime = 0;
    p.anim = step === 1 ? 'attack1' : step === 2 ? 'attack2' : 'attack3';
    p.animDuration = (step === 3 ? 0.34 : 0.24) / spd;
    p.vx = p.facing * (step === 3 ? 250 : 150);
    p.squashX = 1.14;
    p.squashY = 0.9;
    soundEngine.playSwing(step === 3);
  }

  private startAttack(kind: 'heavy' | 'air_attack'): void {
    const p = this.player;
    const spd = this.stats.attackSpeedMul;
    p.blocking = false;
    p.attackHasHit = false;
    p.animTime = 0;
    p.anim = kind;
    p.animDuration = (kind === 'heavy' ? 0.44 : 0.28) / spd;
    if (kind === 'heavy') {
      p.vx = p.facing * 180;
    }
    soundEngine.playSwing(kind === 'heavy');
  }

  private executePlayerAttackHit(): void {
    const p = this.player;
    const hero = HEROES[p.heroId];

    if (p.anim === 'attack1') {
      this.spawnSlash(p.x + p.facing * 24, p.y - 44, p.facing, -1.35, 0.95, 68, 13, hero.accentColor, hero.glowColor);
      this.hitEnemiesInArc(p.x, p.y - 44, p.facing, 88, this.stats.attackDamage, false, 160);
    } else if (p.anim === 'attack2') {
      this.spawnSlash(p.x + p.facing * 26, p.y - 46, p.facing, 1.1, -1.25, 74, 14, hero.accentColor, hero.glowColor);
      this.hitEnemiesInArc(p.x, p.y - 44, p.facing, 94, Math.round(this.stats.attackDamage * 1.15), false, 190);
    } else if (p.anim === 'attack3') {
      this.spawnSlash(p.x + p.facing * 30, p.y - 46, p.facing, -1.8, 1.5, 86, 18, hero.accentColor, '#ffffff');
      this.hitEnemiesInArc(p.x, p.y - 44, p.facing, 108, Math.round(this.stats.attackDamage * 1.45), true, 320);
      this.shakeMag = Math.max(this.shakeMag, 5);
    } else if (p.anim === 'heavy') {
      this.spawnSlash(p.x + p.facing * 32, p.y - 40, p.facing, -1.9, 1.15, 96, 22, hero.accentColor, '#fde047');
      this.spawnBurst(p.x + p.facing * 64, GROUND_Y - 4, hero.accentColor, 14, 240);
      this.hitEnemiesInArc(p.x, p.y - 44, p.facing, 122, Math.round(this.stats.attackDamage * 2.05), true, 420);
      this.shakeMag = Math.max(this.shakeMag, 9);
      triggerHaptic(this.save.settings.vibration, 24);
    } else if (p.anim === 'air_attack') {
      this.spawnSlash(p.x, p.y - 44, p.facing, -2.5, 2.4, 78, 16, hero.accentColor, '#ffffff');
      this.hitEnemiesInRadius(p.x + p.facing * 18, p.y - 46, 98, Math.round(this.stats.attackDamage * 1.3), false, 220);
    }
  }

  private applyPhysics(dt: number): void {
    const p = this.player;
    p.x += p.vx * dt;
    p.vy += GRAVITY * dt;
    p.y += p.vy * dt;

    if (p.x < 34) p.x = 34;
    if (p.x > this.mission.arenaWidth - 34) p.x = this.mission.arenaWidth - 34;

    if (p.y >= GROUND_Y) {
      if (!p.grounded && p.vy > 280) {
        p.squashX = 1.2;
        p.squashY = 0.82;
        this.spawnBurst(p.x, GROUND_Y, '#52525b', 5, 90);
      }
      p.y = GROUND_Y;
      p.vy = 0;
      p.grounded = true;
    } else {
      p.grounded = false;
    }
  }

  private updateScarf(dt: number): void {
    const p = this.player;
    const anchorX = p.x - p.facing * 6;
    const anchorY = p.y - 58;
    p.scarf[0].x = anchorX;
    p.scarf[0].y = anchorY;

    for (let i = 1; i < p.scarf.length; i++) {
      const prev = p.scarf[i - 1];
      const curr = p.scarf[i];
      // Flutter backward relative to facing + subtle wind
      curr.x += (-p.facing * 45 - p.vx * 0.12) * dt;
      curr.y += (Math.sin(this.time * 9 + i) * 32 + 22) * dt;

      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const dist = Math.hypot(dx, dy) || 1;
      const maxLen = 10;
      if (dist > maxLen) {
        curr.x = prev.x + (dx / dist) * maxLen;
        curr.y = prev.y + (dy / dist) * maxLen;
      }
    }
  }

  private hitEnemiesInArc(
    originX: number,
    originY: number,
    facing: 1 | -1,
    range: number,
    baseDamage: number,
    breaksGuard: boolean,
    knockback: number
  ): void {
    let hitAny = false;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.x - originX;
      const dy = e.y - e.height * 0.5 - originY;
      // Check forward arc with generous close-quarters overlap
      if (dx * facing >= -24 && Math.abs(dx) <= range + e.width * 0.45 && Math.abs(dy) <= 95 + e.height * 0.4) {
        this.damageEnemy(e, baseDamage, facing, breaksGuard, knockback);
        hitAny = true;
      }
    }
    if (hitAny && breaksGuard) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    }
  }

  private hitEnemiesInRadius(
    cx: number,
    cy: number,
    radius: number,
    baseDamage: number,
    breaksGuard: boolean,
    knockback: number,
    hitstop = 0.035
  ): void {
    let hitAny = false;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const ex = e.x;
      const ey = e.y - e.height * 0.5;
      if (Math.hypot(ex - cx, ey - cy) <= radius + e.width * 0.4) {
        const dir: 1 | -1 = ex >= cx ? 1 : -1;
        this.damageEnemy(e, baseDamage, dir, breaksGuard, knockback);
        hitAny = true;
      }
    }
    if (hitAny) {
      this.hitstopTimer = Math.max(this.hitstopTimer, hitstop);
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    baseDamage: number,
    hitDir: 1 | -1,
    breaksGuard: boolean,
    knockback: number
  ): void {
    // Check Dark Knight / Elite front shield block
    const hittingFront = hitDir !== e.facing;
    if (
      e.canBlock &&
      hittingFront &&
      !breaksGuard &&
      e.state === 'chase' &&
      Math.random() < 0.48
    ) {
      const chip = Math.max(2, Math.round(baseDamage * 0.2));
      e.hp -= chip;
      e.vx = hitDir * knockback * 0.35;
      this.spawnDamageNumber(e.x, e.y - e.height - 8, `${chip} BLOCKED`, '#94a3b8', 0.85);
      soundEngine.playParry(false);
      this.spawnBurst(e.x + e.facing * 18, e.y - 46, '#94a3b8', 6, 140);
      return;
    }

    const isCrit = Math.random() < this.stats.critChance;
    const dmg = Math.max(1, Math.round(baseDamage * (isCrit ? 1.65 : 0.94 + Math.random() * 0.12)));
    e.hp -= dmg;
    e.hitFlash = 0.11;

    // Knockback & custom damage/stagger animation
    const kbMul = e.kind === 'boss' ? 0.34 : e.enemyClass === 'brute' ? 0.45 : 1.0;
    e.vx = hitDir * knockback * kbMul;
    if (e.kind === 'enemy' && (e.state === 'chase' || e.state === 'recover' || breaksGuard)) {
      e.state = 'hurt';
      e.stunTimer = breaksGuard ? 0.34 : 0.2;
      e.stateTimer = 0;
    } else if (e.kind === 'boss' && breaksGuard && e.state !== 'special_exec') {
      // Heavy & Special blows can briefly stagger bosses with custom recoil animation
      e.state = 'hurt';
      e.stunTimer = 0.26;
      e.stateTimer = 0;
    }

    this.comboCount += 1;
    this.comboTimer = 2.6;
    this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + (isCrit ? 6 : 4));

    soundEngine.playHit(isCrit, breaksGuard);
    this.spawnBurst(e.x, e.y - e.height * 0.55, isCrit ? '#fde047' : e.accent, isCrit ? 12 : 8, 220);
    this.spawnDamageNumber(
      e.x + (Math.random() - 0.5) * 18,
      e.y - e.height - 6,
      isCrit ? `${dmg}!` : `${dmg}`,
      isCrit ? '#fde047' : '#f8fafc',
      isCrit ? 1.25 : 1.0
    );

    if (e.kind === 'boss') {
      this.checkBossPhaseTransition(e);
    }

    if (e.hp <= 0) {
      e.hp = 0;
      e.state = 'dead';
      e.deadTimer = 0;
      this.kills += 1;
      const comboBonus = Math.min(1.5, 1 + this.comboCount * 0.02);
      const earnedCoins = Math.round(e.coinValue * comboBonus);
      this.coinsEarned += earnedCoins;
      this.xpEarned += e.xpValue;
      this.spawnBurst(e.x, e.y - e.height * 0.5, e.accent, e.kind === 'boss' ? 38 : 16, 300);
      if (e.kind === 'boss') {
        this.bossSlain = {
          name: e.name,
          title: e.title ?? '',
          bountyCoins: earnedCoins,
          bountyXp: e.xpValue,
        };
        this.hitstopTimer = 0.14;
        this.shakeMag = 18;
        soundEngine.playBossRoar();
      }
    }
  }

  private checkBossPhaseTransition(boss: EnemyEntity): void {
    const ratio = boss.hp / boss.maxHp;
    if (boss.maxPhases === 2 && boss.phase === 1 && ratio <= 0.5) {
      boss.phase = 2;
      boss.speed *= 1.18;
      boss.attackCooldown *= 0.82;
      boss.windupTime *= 0.86;
      boss.state = 'hurt';
      boss.stunTimer = 0.48;
      boss.hitFlash = 0.25;
      this.shakeMag = 14;
      soundEngine.playBossRoar();
      this.showBanner(`${boss.name.toUpperCase()} — PHASE 2 AWAKENED!`, 2.0);
      this.spawnBurst(boss.x, boss.y - 70, boss.secondaryAccent, 30, 360);
    } else if (boss.maxPhases === 3) {
      if (boss.phase === 1 && ratio <= 0.66) {
        boss.phase = 2;
        boss.speed *= 1.12;
        boss.attackCooldown *= 0.85;
        boss.state = 'hurt';
        boss.stunTimer = 0.45;
        boss.hitFlash = 0.22;
        this.shakeMag = 13;
        soundEngine.playBossRoar();
        this.showBanner(`${boss.name.toUpperCase()} — ECLIPSE PHASE II`, 2.0);
        this.spawnBurst(boss.x, boss.y - 70, boss.secondaryAccent, 28, 350);
      } else if (boss.phase === 2 && ratio <= 0.33) {
        boss.phase = 3;
        boss.speed *= 1.15;
        boss.attackCooldown *= 0.8;
        boss.windupTime *= 0.82;
        boss.state = 'hurt';
        boss.stunTimer = 0.52;
        boss.hitFlash = 0.28;
        this.shakeMag = 16;
        soundEngine.playBossRoar();
        this.showBanner(`${boss.name.toUpperCase()} — FINAL ECLIPSE!`, 2.2);
        this.spawnBurst(boss.x, boss.y - 70, '#ef4444', 36, 400);
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.cooldownTimer > 0) e.cooldownTimer -= dt;

      if (e.state === 'dead') {
        e.deadTimer += dt;
        e.vx *= Math.exp(-8 * dt);
        e.x += e.vx * dt;
        if (e.deadTimer >= 0.72) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.state === 'hurt') {
        e.stunTimer -= dt;
        e.vx *= Math.exp(-10 * dt);
        e.x += e.vx * dt;
        e.x = Math.max(36, Math.min(this.mission.arenaWidth - 36, e.x));
        if (e.stunTimer <= 0) {
          e.state = 'chase';
        }
        continue;
      }

      const dx = this.player.x - e.x;
      const dist = Math.abs(dx);
      const dirToPlayer: 1 | -1 = dx >= 0 ? 1 : -1;

      if (e.kind === 'boss') {
        this.updateBossAI(e, dt, dx, dist, dirToPlayer);
      } else {
        this.updateStandardEnemyAI(e, dt, dist, dirToPlayer);
      }

      // Gravity for grounded enemies
      if (!e.flying) {
        e.vy += GRAVITY * dt;
        e.y += e.vy * dt;
        if (e.y >= GROUND_Y) {
          e.y = GROUND_Y;
          e.vy = 0;
        }
      }

      e.x += e.vx * dt;
      e.x = Math.max(36, Math.min(this.mission.arenaWidth - 36, e.x));
    }
  }

  private updateStandardEnemyAI(
    e: EnemyEntity,
    dt: number,
    dist: number,
    dirToPlayer: 1 | -1
  ): void {
    if (e.state === 'chase') {
      e.facing = dirToPlayer;
      if (e.flying) {
        const idealDist = 230;
        if (dist > idealDist + 30) {
          e.vx = dirToPlayer * e.speed;
        } else if (dist < idealDist - 55) {
          e.vx = -dirToPlayer * e.speed * 0.85;
        } else {
          e.vx *= Math.exp(-8 * dt);
        }
        if (dist <= e.attackRange && e.cooldownTimer <= 0) {
          e.state = 'windup';
          e.stateTimer = e.windupTime;
          e.vx = 0;
        }
      } else {
        if (dist > e.attackRange * 0.85) {
          e.vx = dirToPlayer * e.speed;
        } else {
          e.vx *= Math.exp(-12 * dt);
          if (e.cooldownTimer <= 0) {
            e.state = 'windup';
            e.stateTimer = e.windupTime;
            e.hasHitPlayer = false;
            e.vx = 0;
          }
        }
      }
    } else if (e.state === 'windup') {
      e.vx *= Math.exp(-12 * dt);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'attack';
        e.stateTimer = 0.22;
        e.hasHitPlayer = false;
        if (e.flying) {
          // Fire dark orb at player
          const angle = Math.atan2(this.player.y - 44 - (e.y - 40), this.player.x - e.x);
          this.spawnProjectile({
            fromPlayer: false,
            kind: 'orb',
            x: e.x + e.facing * 20,
            y: e.y - 40,
            vx: Math.cos(angle) * 350,
            vy: Math.sin(angle) * 350,
            radius: 11,
            damage: e.damage,
            life: 2.2,
            color: e.accent,
            piercing: false,
          });
        } else {
          e.vx = e.facing * (e.enemyClass === 'assassin' ? 320 : 170);
          this.spawnSlash(
            e.x + e.facing * 22,
            e.y - e.height * 0.5,
            e.facing,
            -1.4,
            1.1,
            e.attackRange * 0.78,
            12,
            e.accent,
            '#ffffff'
          );
        }
      }
    } else if (e.state === 'attack') {
      e.stateTimer -= dt;
      e.vx *= Math.exp(-10 * dt);
      if (!e.flying && !e.hasHitPlayer && e.stateTimer < 0.16) {
        e.hasHitPlayer = true;
        const dx = this.player.x - e.x;
        const dy = Math.abs(this.player.y - e.y);
        if (dx * e.facing >= -18 && Math.abs(dx) <= e.attackRange + 16 && dy < 72) {
          this.damagePlayer(e.damage, e.facing, e.enemyClass === 'brute');
        }
      }
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = 0.25;
        e.cooldownTimer = e.attackCooldown;
      }
    } else if (e.state === 'recover') {
      e.vx *= Math.exp(-10 * dt);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'chase';
      }
    }
  }

  private updateBossAI(
    b: EnemyEntity,
    dt: number,
    dx: number,
    dist: number,
    dirToPlayer: 1 | -1
  ): void {
    if (b.state === 'chase') {
      b.facing = dirToPlayer;
      if (dist > b.attackRange * 0.9) {
        b.vx = dirToPlayer * b.speed;
      } else {
        b.vx *= Math.exp(-10 * dt);
      }

      if (b.cooldownTimer <= 0) {
        b.patternIndex = (b.patternIndex + 1) % 4;
        // Choose special pattern based on boss & phase
        if (b.patternIndex === 0 && dist <= b.attackRange + 35) {
          b.telegraphType = 'melee';
          b.state = 'windup';
          b.stateTimer = b.windupTime;
        } else if (b.patternIndex === 1) {
          // Dash cleave or leap slam
          b.telegraphType = 'dash';
          b.state = 'special_windup';
          b.stateTimer = b.windupTime * 1.15;
          b.vx = 0;
        } else if (b.patternIndex === 2 && (b.phase >= 2 || b.bossId === 'nyx' || b.bossId === 'umbra')) {
          // Ranged wave / orbs
          b.telegraphType = 'ranged';
          b.state = 'special_windup';
          b.stateTimer = b.windupTime;
          b.vx = 0;
        } else if (b.patternIndex === 3 && (b.phase >= 2 || b.bossId === 'gorgath' || b.bossId === 'malakor')) {
          // Ground shockwave / pillars
          b.telegraphType = 'pillars';
          b.state = 'special_windup';
          b.stateTimer = b.windupTime * 1.25;
          b.targetX = this.player.x;
          b.vx = 0;
        } else if (dist <= b.attackRange + 50) {
          b.telegraphType = 'melee';
          b.state = 'windup';
          b.stateTimer = b.windupTime;
        }
      }
    } else if (b.state === 'windup' || b.state === 'special_windup') {
      b.vx *= Math.exp(-14 * dt);
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.state = b.state === 'windup' ? 'attack' : 'special_exec';
        b.hasHitPlayer = false;
        if (b.telegraphType === 'melee') {
          b.stateTimer = 0.28;
          b.vx = b.facing * 260;
          this.spawnSlash(b.x + b.facing * 32, b.y - 68, b.facing, -1.7, 1.3, 112, 20, b.accent, '#ffffff');
          soundEngine.playSwing(true);
        } else if (b.telegraphType === 'dash') {
          b.stateTimer = 0.36;
          b.vx = b.facing * 640;
          soundEngine.playSwing(true);
        } else if (b.telegraphType === 'ranged') {
          b.stateTimer = 0.3;
          const count = b.phase >= 3 ? 3 : 2;
          for (let k = 0; k < count; k++) {
            this.spawnProjectile({
              fromPlayer: false,
              kind: 'wave',
              x: b.x + b.facing * 44,
              y: b.y - 52 - k * 28,
              vx: b.facing * (410 + k * 70),
              vy: 0,
              radius: 36,
              damage: Math.round(b.damage * 0.85),
              life: 2.0,
              color: b.secondaryAccent,
              piercing: true,
            });
          }
          soundEngine.playSpecial();
        } else if (b.telegraphType === 'pillars') {
          b.stateTimer = 0.42;
          b.vy = -340;
          const baseTx = b.targetX ?? this.player.x;
          const offsets = b.phase >= 2 ? [-140, 0, 140] : [-90, 90];
          for (const off of offsets) {
            this.spawnProjectile({
              fromPlayer: false,
              kind: 'pillar',
              x: Math.max(60, Math.min(this.mission.arenaWidth - 60, baseTx + off)),
              y: GROUND_Y,
              vx: 0,
              vy: 0,
              radius: 42,
              damage: Math.round(b.damage * 1.1),
              life: 0.48,
              color: b.accent,
              piercing: true,
            });
          }
          this.shakeMag = Math.max(this.shakeMag, 10);
          soundEngine.playHit(false, true);
        }
      }
    } else if (b.state === 'attack' || b.state === 'special_exec') {
      b.stateTimer -= dt;
      if (b.telegraphType !== 'dash') {
        b.vx *= Math.exp(-8 * dt);
      }
      if ((b.telegraphType === 'melee' || b.telegraphType === 'dash') && !b.hasHitPlayer) {
        if (Math.abs(dx) <= b.attackRange + 24 && Math.abs(this.player.y - b.y) < 88) {
          b.hasHitPlayer = true;
          this.damagePlayer(
            b.telegraphType === 'dash' ? Math.round(b.damage * 1.15) : b.damage,
            b.facing,
            b.telegraphType === 'dash'
          );
        }
      }
      if (b.stateTimer <= 0) {
        b.state = 'recover';
        b.stateTimer = b.phase >= 2 ? 0.34 : 0.48;
        b.cooldownTimer = b.attackCooldown;
      }
    } else if (b.state === 'recover') {
      b.vx *= Math.exp(-10 * dt);
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.state = 'chase';
      }
    }
  }

  private damagePlayer(rawDamage: number, hitDir: 1 | -1, heavyHit: boolean): void {
    const p = this.player;
    if (p.invulnTimer > 0 || this.status !== 'playing') return;

    // Check blocking & perfect parry!
    if (p.blocking && hitDir !== p.facing) {
      const riposteRank = this.save.skillRanks.iron_riposte || 0;
      if (p.blockStartTimer > 0) {
        // PERFECT PARRY!
        soundEngine.playParry(true);
        triggerHaptic(this.save.settings.vibration, 30);
        this.hitstopTimer = 0.055;
        this.shakeMag = Math.max(this.shakeMag, 7);
        p.energy = Math.min(p.maxEnergy, p.energy + 18 + riposteRank * 4);
        this.spawnDamageNumber(p.x, p.y - 84, 'PARRY!', '#fde047', 1.25);
        this.spawnBurst(p.x + p.facing * 22, p.y - 48, '#fde047', 14, 240);
        if (riposteRank > 0) {
          this.hitEnemiesInRadius(
            p.x,
            p.y - 44,
            135,
            Math.round(this.stats.attackDamage * (0.9 + riposteRank * 0.25)),
            true,
            260
          );
        }
        return;
      }

      // Standard Guard Block (reduces damage by 75%)
      const blockedDmg = Math.max(1, Math.round(rawDamage * 0.25));
      p.hp = Math.max(0, p.hp - blockedDmg);
      p.vx = hitDir * 140;
      soundEngine.playParry(false);
      this.spawnDamageNumber(p.x, p.y - 78, `${blockedDmg} GUARD`, '#93c5fd', 0.9);
      this.spawnBurst(p.x + p.facing * 18, p.y - 46, '#93c5fd', 7, 150);
      return;
    }

    const mitigated = Math.max(1, Math.round(rawDamage * (1 - this.stats.defense)));
    p.hp = Math.max(0, p.hp - mitigated);
    p.hitFlash = 0.14;
    p.invulnTimer = 0.55;
    p.vx = hitDir * (heavyHit ? 310 : 210);
    p.vy = heavyHit ? -210 : -110;
    p.grounded = false;
    p.anim = 'hurt';
    p.animTime = 0;
    p.animDuration = 0.26;
    p.bufferedAttack = null;
    this.comboCount = 0;

    soundEngine.playHit(false, heavyHit);
    triggerHaptic(this.save.settings.vibration, heavyHit ? 40 : 22);
    this.shakeMag = Math.max(this.shakeMag, heavyHit ? 11 : 6);
    this.spawnDamageNumber(p.x, p.y - 82, `-${mitigated}`, '#ef4444', 1.15);
    this.spawnBurst(p.x, p.y - 44, '#ef4444', 12, 220);

    if (p.hp <= 0) {
      p.hp = 0;
      p.anim = 'death';
      p.animTime = 0;
      p.animDuration = 1.2;
      this.status = 'defeat';
      this.endDelayTimer = 1.35;
      this.showBanner('FALLEN IN BATTLE', 3.0);
    }
  }

  private updateProjectiles(dt: number): void {
    for (const pr of this.projectiles) {
      if (!pr.active) continue;
      pr.life -= dt;
      if (pr.life <= 0) {
        pr.active = false;
        continue;
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.fromPlayer) {
        for (const e of this.enemies) {
          if (e.state === 'dead' || pr.hitIds.has(e.id)) continue;
          const ey = e.y - e.height * 0.5;
          if (Math.hypot(e.x - pr.x, ey - pr.y) <= pr.radius + e.width * 0.5) {
            pr.hitIds.add(e.id);
            this.damageEnemy(e, pr.damage, pr.vx >= 0 ? 1 : -1, true, 240);
            if (!pr.piercing) {
              pr.active = false;
              break;
            }
          }
        }
      } else {
        // Enemy projectile hitting player
        const p = this.player;
        const py = p.y - 42;
        const hit =
          pr.kind === 'pillar'
            ? Math.abs(p.x - pr.x) <= pr.radius * 0.55 && p.y > GROUND_Y - 175
            : Math.hypot(p.x - pr.x, py - pr.y) <= pr.radius + 18;
        if (hit) {
          const hitDir: 1 | -1 = pr.vx !== 0 ? (pr.vx >= 0 ? 1 : -1) : p.x >= pr.x ? 1 : -1;
          this.damagePlayer(pr.damage, hitDir, pr.kind === 'pillar');
          if (!pr.piercing) pr.active = false;
        }
      }
    }
  }

  private updateParticlesAndNumbers(dt: number): void {
    for (const s of this.slashes) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) s.active = false;
    }

    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.y > GROUND_Y) {
        pt.y = GROUND_Y;
        pt.vy *= -0.35;
      }
    }

    for (const dn of this.damageNumbers) {
      if (!dn.active) continue;
      dn.life -= dt;
      if (dn.life <= 0) {
        dn.active = false;
        continue;
      }
      dn.y += dn.vy * dt;
      dn.vy *= Math.exp(-3 * dt);
    }
  }

  private spawnProjectile(cfg: {
    fromPlayer: boolean;
    kind: 'wave' | 'orb' | 'pillar' | 'dagger';
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    damage: number;
    life: number;
    color: string;
    piercing: boolean;
  }): void {
    for (const pr of this.projectiles) {
      if (!pr.active) {
        pr.active = true;
        pr.fromPlayer = cfg.fromPlayer;
        pr.kind = cfg.kind;
        pr.x = cfg.x;
        pr.y = cfg.y;
        pr.vx = cfg.vx;
        pr.vy = cfg.vy;
        pr.radius = cfg.radius;
        pr.damage = cfg.damage;
        pr.life = cfg.life;
        pr.maxLife = cfg.life;
        pr.color = cfg.color;
        pr.piercing = cfg.piercing;
        pr.hitIds.clear();
        return;
      }
    }
  }

  private spawnSlash(
    x: number,
    y: number,
    facing: 1 | -1,
    startAngle: number,
    endAngle: number,
    radius: number,
    thickness: number,
    color: string,
    glow: string
  ): void {
    for (const s of this.slashes) {
      if (!s.active) {
        s.active = true;
        s.x = x;
        s.y = y;
        s.facing = facing;
        s.startAngle = Math.min(startAngle, endAngle);
        s.endAngle = Math.max(startAngle, endAngle);
        s.radius = radius;
        s.thickness = thickness;
        s.color = color;
        s.glow = glow;
        s.life = 0.16;
        s.maxLife = 0.16;
        return;
      }
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    const cap = this.quality === 'low' ? Math.ceil(count * 0.45) : count;
    let spawned = 0;
    for (const pt of this.particles) {
      if (pt.active) continue;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      pt.active = true;
      pt.x = x;
      pt.y = y;
      pt.vx = Math.cos(a) * sp;
      pt.vy = Math.sin(a) * sp - 90;
      pt.size = 2.5 + Math.random() * 3.5;
      pt.color = color;
      pt.life = 0.25 + Math.random() * 0.3;
      pt.maxLife = pt.life;
      pt.gravity = 520;
      spawned += 1;
      if (spawned >= cap) return;
    }
  }

  private spawnDamageNumber(
    x: number,
    y: number,
    text: string,
    color: string,
    scale: number
  ): void {
    for (const dn of this.damageNumbers) {
      if (!dn.active) {
        dn.active = true;
        dn.x = x;
        dn.y = y;
        dn.vy = -78;
        dn.text = text;
        dn.color = color;
        dn.scale = scale;
        dn.life = 0.72;
        dn.maxLife = 0.72;
        return;
      }
    }
  }

  public getRenderState(): RenderWorldState {
    const shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
    const shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
    return {
      biome: this.mission.biome,
      arenaWidth: this.mission.arenaWidth,
      camX: this.camX,
      camZoom: this.camZoom,
      shakeX,
      shakeY,
      time: this.time,
      quality: this.quality,
      ultimateDim: this.ultimateDim,
      player: this.player,
      enemies: this.enemies,
      projectiles: this.projectiles,
      slashes: this.slashes,
      particles: this.particles,
      damageNumbers: this.damageNumbers,
      embers: this.embers,
    };
  }

  public getHudSnapshot(): HudSnapshot {
    const boss = this.enemies.find((e) => e.kind === 'boss' && e.state !== 'dead');
    const specialMax = Math.max(2.0, 3.6 - ((this.save.skillRanks.eclipse_wave || 1) - 1) * 0.3);
    const dashMax = Math.max(0.55, 1.1 - (this.save.skillRanks.shadow_dash || 0) * 0.1);

    return {
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      energy: Math.floor(this.player.energy),
      maxEnergy: this.player.maxEnergy,
      comboCount: this.comboCount,
      comboTimer: this.comboTimer,
      waveIndex: this.waveIndex + 1,
      totalWaves: this.mission.waves.length,
      enemiesRemaining: this.enemies.filter((e) => e.state !== 'dead').length,
      coinsEarned: this.coinsEarned,
      xpEarned: this.xpEarned,
      kills: this.kills,
      specialCooldown: Math.max(0, this.player.specialCooldown),
      specialMaxCooldown: specialMax,
      ultimateCooldown: Math.max(0, this.player.ultimateCooldown),
      ultimateMaxCooldown: 10.0,
      dashCooldown: Math.max(0, this.player.dashCooldown),
      dashMaxCooldown: dashMax,
      bannerText: this.bannerText,
      zoom: this.userZoom,
      bossSlain: this.bossSlain,
      boss: boss
        ? {
            name: boss.name,
            title: boss.title ?? '',
            hp: Math.max(0, Math.ceil(boss.hp)),
            maxHp: boss.maxHp,
            phase: boss.phase,
            maxPhases: boss.maxPhases,
            accent: boss.accent,
          }
        : null,
      status: this.status,
    };
  }
}

export { LOGICAL_HEIGHT };
