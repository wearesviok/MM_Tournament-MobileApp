import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import type { Kit, SportMove } from './kits';
import { skinTone, type AthleteLook } from './looks';
import { ARM, ArmSvg, BALL, BallSvg, EYE, EYES, EyeSvg, H, HEAD, HeadSvg, HIP_Y, JOINTS, LEG, LegSvg, TorsoSvg, W, type Mouth } from './parts';

/**
 * Full-body athlete in flat vector style, wearing the kit of the player's
 * primary sport. Head, arms, legs, eyes and the ball are separate
 * Animated.Views moved on the UI thread by Reanimated.
 *
 * Base canvas 160 × 320; `width` scales it (vectors stay sharp).
 * Idle: breathing, blinking, a slow head tilt. `ref.play()` runs a move:
 * the kit's sport move (juggle, drive, smash, dink, jump) or wave / cheer / wink.
 * Raised arms stay close to vertical so every move fits inside the Home arch.
 */

export type AthleteAction = SportMove | 'wave' | 'cheer' | 'wink';

export type AthleteHandle = {
  /** Play a move; with no argument, the next one in this kit's cycle. */
  play: (action?: AthleteAction) => void;
};

type Props = {
  look: AthleteLook;
  kit: Kit;
  /** Rendered width in pt (height = width × 2). Default 160. */
  width?: number;
  /** Idle loop + moves. Off for static thumbnails and when the screen is hidden. */
  animate?: boolean;
  ref?: Ref<AthleteHandle>;
};

const ARM_REST = 10; // deg, outward
const LEG_REST = 3;
const BALL_KIND = { football: 'football', cricket: 'cricket', badminton: 'shuttle', pickleball: 'pickle', training: null } as const;

export function AthleteFigure({ look, kit, width = W, animate = true, ref }: Props) {
  const s = width / W;
  const px = (n: number) => n * s;
  const reduced = useReducedMotion();
  const live = animate && !reduced;
  const skin = skinTone(look.skin);
  const joints = JOINTS[look.body];
  const ballKind = BALL_KIND[kit.sport];
  const restBall = kit.prop === 'football' ? 1 : 0;

  const bob = useSharedValue(0);
  const tilt = useSharedValue(0);
  const headRot = useSharedValue(0);
  const headY = useSharedValue(0);
  const lArm = useSharedValue(ARM_REST);
  const rArm = useSharedValue(-ARM_REST);
  const lLeg = useSharedValue(LEG_REST);
  const rLeg = useSharedValue(-LEG_REST);
  const rLegY = useSharedValue(0);
  const lEye = useSharedValue(1);
  const rEye = useSharedValue(1);
  const ballX = useSharedValue(0);
  const ballY = useSharedValue(0);
  const ballO = useSharedValue(restBall);
  const ballRot = useSharedValue(0);

  const [mouth, setMouth] = useState<Mouth | null>(null);
  const mouthTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const next = useRef(0);

  const idleBob = () =>
    withRepeat(withSequence(withTiming(-1.6, { duration: 1500, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.sin) })), -1);

  // Idle loop + blinking while live; everything back to rest otherwise (and on a kit change).
  useEffect(() => {
    const all: SharedValue<number>[] = [bob, tilt, headRot, headY, lArm, rArm, lLeg, rLeg, rLegY, lEye, rEye, ballX, ballY, ballO, ballRot];
    all.forEach(cancelAnimation);
    bob.set(0);
    tilt.set(0);
    headRot.set(0);
    headY.set(0);
    lArm.set(ARM_REST);
    rArm.set(-ARM_REST);
    lLeg.set(LEG_REST);
    rLeg.set(-LEG_REST);
    rLegY.set(0);
    lEye.set(1);
    rEye.set(1);
    ballX.set(0);
    ballY.set(0);
    ballO.set(restBall);
    ballRot.set(0);
    if (!live) return;

    bob.set(idleBob());
    const ease = { easing: Easing.inOut(Easing.sin) };
    tilt.set(withRepeat(withSequence(withTiming(2, { duration: 2000, ...ease }), withTiming(-2, { duration: 4000, ...ease }), withTiming(0, { duration: 2000, ...ease })), -1));

    let timer: ReturnType<typeof setTimeout>;
    const blink = () => {
      timer = setTimeout(() => {
        const shut = () => withSequence(withTiming(0.1, { duration: 70 }), withTiming(1, { duration: 110 }));
        lEye.set(shut());
        rEye.set(shut());
        blink();
      }, 2600 + Math.random() * 2600);
    };
    blink();
    return () => {
      clearTimeout(timer);
      all.forEach(cancelAnimation);
    };
    // Shared values are stable; idleBob only builds an animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, kit.sport]);

  useEffect(
    () => () => {
      if (mouthTimer.current) clearTimeout(mouthTimer.current);
    },
    [],
  );

  const showMouth = useCallback((m: Mouth, ms: number) => {
    if (mouthTimer.current) clearTimeout(mouthTimer.current);
    setMouth(m);
    mouthTimer.current = setTimeout(() => setMouth(null), ms);
  }, []);

  const play = useCallback(
    (action?: AthleteAction) => {
      if (!live) return;
      const cycle: AthleteAction[] = [kit.move, 'wave', 'cheer', 'wink'];
      const a = action ?? cycle[next.current++ % cycle.length] ?? 'wave';
      const t = (v: number, duration: number, easing = Easing.inOut(Easing.quad)) => withTiming(v, { duration, easing });
      const up = Easing.out(Easing.quad);
      const down = Easing.in(Easing.quad);
      switch (a) {
        case 'wave':
          // Free (left) hand; the right one may hold a bat or racket.
          lArm.set(withSequence(t(168, 320), withRepeat(withSequence(t(150, 170), t(178, 170)), 3), t(ARM_REST, 380)));
          headRot.set(withSequence(t(6, 320), withDelay(1000, t(0, 380))));
          showMouth('grin', 1500);
          break;
        case 'cheer':
          lArm.set(withSequence(t(165, 260), withRepeat(withSequence(t(150, 150), t(172, 150)), 3), t(ARM_REST, 350)));
          rArm.set(withSequence(t(-165, 260), withRepeat(withSequence(t(-150, 150), t(-172, 150)), 3), t(-ARM_REST, 350)));
          bob.set(withSequence(t(-12, 180, up), t(0, 200, down), t(-12, 180, up), t(0, 200, down), idleBob()));
          showMouth('open', 1300);
          break;
        case 'wink':
          rEye.set(withSequence(t(0.12, 90), withDelay(650, t(1, 120))));
          headRot.set(withSequence(t(8, 200), withDelay(700, t(0, 300))));
          showMouth('cheeky', 1150);
          break;
        case 'juggle':
          // Ball pops off the right foot and bounces on the knee three times.
          ballX.set(withSequence(t(-18, 250), withDelay(1700, t(0, 300))));
          ballY.set(withSequence(t(-100, 300, up), withRepeat(withSequence(t(-52, 260, down), t(-100, 260, up)), 3), t(0, 380, down)));
          ballRot.set(withSequence(t(900, 2240, Easing.linear), withTiming(0, { duration: 0 })));
          rLegY.set(withDelay(500, withRepeat(withSequence(t(-12, 120, up), t(0, 400)), 3)));
          showMouth('focused', 2100);
          break;
        case 'drive':
          // Backlift, swing through, the ball flies off the bat.
          rArm.set(withSequence(t(-150, 380), withDelay(120, t(40, 220, up)), withDelay(300, t(-ARM_REST, 420))));
          headRot.set(withSequence(t(-5, 380), withDelay(120, t(6, 220)), withDelay(300, t(0, 420))));
          ballO.set(withSequence(withDelay(560, t(1, 40)), withDelay(330, t(0, 150))));
          ballX.set(withSequence(withTiming(-42, { duration: 0 }), withDelay(560, t(70, 480, up))));
          ballY.set(withSequence(withTiming(-58, { duration: 0 }), withDelay(560, t(-190, 480, up))));
          showMouth('open', 1100);
          break;
        case 'smash':
          // Shuttle drops in, racket up and down, the shuttle shoots away.
          ballO.set(withSequence(t(1, 120), withDelay(640, t(0, 150))));
          ballY.set(withSequence(withTiming(-270, { duration: 0 }), t(-232, 470, down), t(-100, 280, up)));
          ballX.set(withSequence(withTiming(-4, { duration: 0 }), withDelay(470, t(-96, 280, up))));
          rArm.set(withSequence(t(-165, 350), withDelay(100, t(-40, 180, up)), withDelay(250, t(-ARM_REST, 400))));
          bob.set(withSequence(withDelay(250, t(-10, 220, up)), t(0, 230, down), idleBob()));
          showMouth('open', 1000);
          break;
        case 'dink':
          // Soft paddle stroke; the ball arcs over to the left.
          rArm.set(withSequence(t(-45, 260), t(15, 220), t(-30, 220), t(-ARM_REST, 300)));
          ballO.set(withSequence(withDelay(380, t(1, 60)), withDelay(540, t(0, 150))));
          ballX.set(withSequence(withTiming(-6, { duration: 0 }), withDelay(380, t(-112, 640, Easing.linear))));
          ballY.set(withSequence(withTiming(-92, { duration: 0 }), withDelay(380, withSequence(t(-160, 320, up), t(-118, 320, down)))));
          showMouth('smile', 1200);
          break;
        case 'jump':
          // Two star jumps.
          lArm.set(withSequence(t(160, 220), t(ARM_REST, 220), t(160, 220), t(ARM_REST, 220)));
          rArm.set(withSequence(t(-160, 220), t(-ARM_REST, 220), t(-160, 220), t(-ARM_REST, 220)));
          lLeg.set(withSequence(t(14, 220), t(LEG_REST, 220), t(14, 220), t(LEG_REST, 220)));
          rLeg.set(withSequence(t(-14, 220), t(-LEG_REST, 220), t(-14, 220), t(-LEG_REST, 220)));
          bob.set(withSequence(t(-12, 220, up), t(0, 220, down), t(-12, 220, up), t(0, 220, down), idleBob()));
          showMouth('open', 900);
          break;
      }
    },
    // Shared values are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [live, kit.move, showMouth],
  );

  useImperativeHandle(ref, () => ({ play }), [play]);

  const bodyStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bob.get() * s }] }));
  const headStyle = useAnimatedStyle(() => ({ transform: [{ translateY: headY.get() * s }, { rotate: `${headRot.get() + tilt.get()}deg` }] }));
  const lArmStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${lArm.get()}deg` }] }));
  const rArmStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rArm.get()}deg` }] }));
  const lLegStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${lLeg.get()}deg` }] }));
  const rLegStyle = useAnimatedStyle(() => ({ transform: [{ translateY: rLegY.get() * s }, { rotate: `${rLeg.get()}deg` }] }));
  const lEyeStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: lEye.get() }] }));
  const rEyeStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: rEye.get() }] }));
  const ballStyle = useAnimatedStyle(() => ({
    opacity: ballO.get(),
    transform: [{ translateX: ballX.get() * s }, { translateY: ballY.get() * s }, { rotate: `${ballRot.get()}deg` }],
  }));

  const box = (x: number, y: number, w: number, h: number): ViewStyle => ({ position: 'absolute', left: px(x), top: px(y), width: px(w), height: px(h) });
  const jointBox = (x: number, y: number, part: { w: number; h: number; px: number; py: number }): ViewStyle => ({
    ...box(x - part.px, y - part.py, part.w, part.h),
    transformOrigin: [px(part.px), px(part.py), 0],
  });
  const face = mouth ?? look.face;
  const eyeKind = look.face === 'cool' ? 'none' : look.face === 'grin' || mouth === 'open' || mouth === 'grin' ? 'happy' : 'dot';
  const [shL, shR] = joints.shoulders;
  const [hipL, hipR] = joints.hips;

  return (
    <View style={{ width: px(W), height: px(H) }} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, bodyStyle]}>
        <Animated.View style={[jointBox(hipL, HIP_Y, LEG), lLegStyle]}>
          <LegSvg kit={kit} skin={skin} width={px(LEG.w)} mirror />
        </Animated.View>
        <Animated.View style={[jointBox(hipR, HIP_Y, LEG), rLegStyle]}>
          <LegSvg kit={kit} skin={skin} width={px(LEG.w)} />
        </Animated.View>

        <View style={StyleSheet.absoluteFill}>
          <TorsoSvg body={look.body} kit={kit} skin={skin} width={px(W)} />
        </View>

        <Animated.View style={[jointBox(HEAD.x + HEAD.px, HEAD.y + HEAD.py, HEAD), headStyle]}>
          <HeadSvg look={look} kit={kit} skin={skin} mouth={face} width={px(HEAD.w)} />
          {eyeKind !== 'none' && (
            <>
              <Animated.View style={[box(EYES.left.x - EYE / 2, EYES.left.y - EYE / 2, EYE, EYE), lEyeStyle]}>
                <EyeSvg happy={eyeKind === 'happy'} size={px(EYE)} />
              </Animated.View>
              <Animated.View style={[box(EYES.right.x - EYE / 2, EYES.right.y - EYE / 2, EYE, EYE), rEyeStyle]}>
                <EyeSvg happy={eyeKind === 'happy'} size={px(EYE)} />
              </Animated.View>
            </>
          )}
        </Animated.View>

        <Animated.View style={[jointBox(shL, joints.shoulderY, ARM), lArmStyle]}>
          <ArmSvg kit={kit} skin={skin} width={px(ARM.w)} />
        </Animated.View>
        <Animated.View style={[jointBox(shR, joints.shoulderY, ARM), rArmStyle]}>
          <ArmSvg kit={kit} skin={skin} width={px(ARM.w)} holds />
        </Animated.View>

        {ballKind && (
          <Animated.View style={[box(BALL.x, BALL.y, BALL.size, BALL.size), ballStyle]}>
            <BallSvg kind={ballKind} size={px(BALL.size)} />
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
}
