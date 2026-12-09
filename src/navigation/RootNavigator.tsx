import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SplashScreen } from '../components/SplashScreen';
import { useAuth } from '../context/AuthContext';
import { AuthPlaceholderScreen } from '../screens/public/AuthPlaceholderScreen';
import { LegalScreen } from '../screens/public/LegalScreen';
import { LoginScreen } from '../screens/public/LoginScreen';
import { ForgotPasswordScreen, ResetPasswordScreen } from '../screens/public/PasswordResetScreen';
import { RegisterScreen } from '../screens/public/RegisterScreen';
import { MemberShell } from './MemberShell';
import { colors } from '../theme/colors';
import type { AuthStackParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.bg,
    primary: colors.primary,
    text: colors.text,
    card: colors.surface,
    border: colors.border,
  },
};

const MIN_SPLASH_MS = 1200;

export function RootNavigator() {
  const { status } = useAuth();
  const [hold, setHold] = useState(true);
  const [visible, setVisible] = useState(true);
  const opacity = useRef(new Animated.Value(1)).current;
  const ready = status !== 'loading' && !hold;

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (active) setHold(false);
    }, MIN_SPLASH_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    let active = true;
    const fade = Animated.timing(opacity, { toValue: 0, duration: 320, useNativeDriver: true });
    fade.start(({ finished }) => {
      if (active && finished) setVisible(false);
    });
    return () => {
      active = false;
      fade.stop();
    };
  }, [ready, opacity]);

  return (
    <View style={styles.root}>
      {status !== 'loading' && (
        <NavigationContainer theme={navTheme}>
          {status === 'authenticated' ? (
            <MemberShell />
          ) : (
            <AuthStack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
              <AuthStack.Screen name="Login" component={LoginScreen} />
              <AuthStack.Screen name="Register" component={RegisterScreen} />
              <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
              <AuthStack.Screen name="ResetPassword" component={ResetPasswordScreen} />
              <AuthStack.Screen name="VerifyEmail" component={AuthPlaceholderScreen} />
              <AuthStack.Screen name="Terms" component={LegalScreen} />
              <AuthStack.Screen name="Privacy" component={LegalScreen} />
            </AuthStack.Navigator>
          )}
        </NavigationContainer>
      )}
      {visible && (
        <Animated.View pointerEvents={ready ? 'none' : 'auto'} style={[StyleSheet.absoluteFill, { opacity }]}>
          <SplashScreen />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
