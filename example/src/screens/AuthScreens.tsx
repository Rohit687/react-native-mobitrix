import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import {
  Button,
  Field,
  LinkButton,
  Screen,
  Title,
  Body,
} from '../components/ui';
import { login, register } from '../store';
import { colors } from '../theme';

export function SplashScreen({ onDone }: { onDone: () => void }) {
  return (
    <Screen testID="splash-screen">
      <Title>Mobitrix Example</Title>
      <Body>End-to-end demo with login, register, tabs, forms, and lists.</Body>
      <Button testID="splash-continue" title="Continue" onPress={onDone} />
    </Screen>
  );
}

export function OnboardingScreen({
  onSkip,
  onNext,
}: {
  onSkip: () => void;
  onNext: () => void;
}) {
  return (
    <Screen testID="onboarding-screen">
      <Title>Welcome</Title>
      <Body>Use testIDs to drive every flow in this sample app.</Body>
      <Button testID="onboarding-next" title="Next" onPress={onNext} />
      <Button
        testID="onboarding-skip"
        title="Skip"
        tone="muted"
        onPress={onSkip}
      />
    </Screen>
  );
}

export function LoginScreen({
  onLoggedIn,
  onRegister,
  onForgot,
}: {
  onLoggedIn: () => void;
  onRegister: () => void;
  onForgot: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  return (
    <Screen testID="login-screen">
      <Title>Login</Title>
      <Body>Sign in with email and password.</Body>
      <Field
        testID="login-email"
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <Field
        testID="login-password"
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      {error ? (
        <Text
          testID="login-error"
          accessibilityLabel="login-error"
          style={styles.error}
        >
          {error}
        </Text>
      ) : null}
      <Button
        testID="login-submit"
        title="Sign in"
        onPress={() => {
          if (!email || !password) {
            setError('Email and password are required');
            return;
          }
          const user = login(email, password);
          if (!user) {
            setError('Invalid email or password');
            return;
          }
          onLoggedIn();
        }}
      />
      <LinkButton
        testID="login-go-register"
        title="Create an account"
        onPress={onRegister}
      />
      <LinkButton
        testID="login-forgot"
        title="Forgot password"
        onPress={onForgot}
      />
    </Screen>
  );
}

export function RegisterScreen({
  onRegistered,
  onLogin,
}: {
  onRegistered: () => void;
  onLogin: () => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  return (
    <Screen testID="register-screen">
      <Title>Register</Title>
      <Field
        testID="register-name"
        placeholder="Name"
        value={name}
        onChangeText={setName}
      />
      <Field
        testID="register-email"
        placeholder="Email"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      <Field
        testID="register-password"
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      <Field
        testID="register-confirm"
        placeholder="Confirm password"
        secureTextEntry
        value={confirm}
        onChangeText={setConfirm}
      />
      {error ? (
        <Text
          testID="register-error"
          accessibilityLabel="register-error"
          style={styles.error}
        >
          {error}
        </Text>
      ) : null}
      <Button
        testID="register-submit"
        title="Create account"
        onPress={() => {
          if (!name || !email || !password) {
            setError('All fields are required');
            return;
          }
          if (password !== confirm) {
            setError('Passwords do not match');
            return;
          }
          const result = register({ name, email, password, bio: 'New member' });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          onRegistered();
        }}
      />
      <LinkButton
        testID="register-go-login"
        title="Back to login"
        onPress={onLogin}
      />
    </Screen>
  );
}

export function ForgotScreen({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <Screen testID="forgot-screen">
      <Title>Forgot password</Title>
      <Field
        testID="forgot-email"
        placeholder="Email"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      <Button
        testID="forgot-submit"
        title="Send reset link"
        onPress={() => setSent(true)}
      />
      {sent ? (
        <Text
          testID="forgot-success"
          accessibilityLabel="forgot-success"
          style={styles.success}
        >
          Reset instructions sent
        </Text>
      ) : null}
      <LinkButton testID="forgot-back" title="Back to login" onPress={onBack} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  error: {
    color: colors.danger,
    marginBottom: 8,
  },
  success: {
    color: colors.success,
  },
});
