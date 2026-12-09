export type AuthStackParamList = {
  Login: { reset?: boolean; userId?: string } | undefined;
  Register: { ref?: string } | undefined;
  ForgotPassword: undefined;
  ResetPassword: { userId?: string; email?: string } | undefined;
  VerifyEmail: { email?: string; userId?: string; justRegistered?: boolean } | undefined;
  Terms: undefined;
  Privacy: undefined;
};

export type MemberStackParamList = {
  Home: undefined;
};
