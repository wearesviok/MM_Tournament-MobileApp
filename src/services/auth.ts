import { USE_MOCKS } from '@/api/config';
import * as api from './auth.api';
import * as mock from './auth.mock';
import type { OnboardingProfile, ProfileSport, SessionUser, SocialResult, VerifyOutcome } from './auth.model';

export * from './auth.model';

/** Auth + profile service. Mock mode (EXPO_PUBLIC_USE_MOCKS=1) keeps the design-phase stubs; otherwise mm-users. */
const impl = USE_MOCKS ? mock : api;

export const socialSignInAvailable: boolean = USE_MOCKS;
export const sendOtp = (phone10: string): Promise<void> => impl.sendOtp(phone10);
export const resendOtp = (phone10: string): Promise<void> => impl.resendOtp(phone10);
export const verifyOtp = (phone10: string, code: string): Promise<VerifyOutcome> => impl.verifyOtp(phone10, code);
export const signInWithGoogle = (): Promise<SocialResult> => impl.signInWithGoogle();
export const signInWithApple = (): Promise<SocialResult> => impl.signInWithApple();
export const saveProfile = (p: OnboardingProfile): Promise<SessionUser> => impl.saveProfile(p);
export const fetchMe = (): Promise<SessionUser | null> => impl.fetchMe();
export const updateSkills = (skills: ProfileSport[]): Promise<SessionUser> => impl.updateSkills(skills);
export const hasStoredSession = (): Promise<boolean> => impl.hasStoredSession();
export const logout = (): Promise<void> => impl.logout();
