import { useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import {
  ForgotScreen,
  LoginScreen,
  OnboardingScreen,
  RegisterScreen,
  SplashScreen,
} from './screens/AuthScreens';
import {
  EditProfileScreen,
  FeedScreen,
  HomeScreen,
  ItemScreen,
  ProfileScreen,
  SearchScreen,
  SettingsScreen,
  TabBar,
  type TabName,
} from './screens/MainScreens';
import { colors } from './theme';

type Route =
  | 'splash'
  | 'onboarding'
  | 'login'
  | 'register'
  | 'forgot'
  | 'main'
  | 'item'
  | 'editProfile';

export default function App() {
  const [route, setRoute] = useState<Route>('splash');
  const [tab, setTab] = useState<TabName>('home');
  const [itemId, setItemId] = useState('item-1');

  const openItem = (id: string) => {
    setItemId(id);
    setRoute('item');
  };

  return (
    <View style={styles.root} testID="app-root">
      <StatusBar barStyle="light-content" />
      {route === 'splash' ? (
        <SplashScreen onDone={() => setRoute('onboarding')} />
      ) : null}
      {route === 'onboarding' ? (
        <OnboardingScreen
          onSkip={() => setRoute('login')}
          onNext={() => setRoute('login')}
        />
      ) : null}
      {route === 'login' ? (
        <LoginScreen
          onLoggedIn={() => {
            setTab('home');
            setRoute('main');
          }}
          onRegister={() => setRoute('register')}
          onForgot={() => setRoute('forgot')}
        />
      ) : null}
      {route === 'register' ? (
        <RegisterScreen
          onRegistered={() => {
            setTab('home');
            setRoute('main');
          }}
          onLogin={() => setRoute('login')}
        />
      ) : null}
      {route === 'forgot' ? (
        <ForgotScreen onBack={() => setRoute('login')} />
      ) : null}
      {route === 'item' ? (
        <ItemScreen id={itemId} onBack={() => setRoute('main')} />
      ) : null}
      {route === 'editProfile' ? (
        <EditProfileScreen onDone={() => setRoute('main')} />
      ) : null}
      {route === 'main' ? (
        <View style={styles.root}>
          {tab === 'home' ? <HomeScreen onOpenItem={openItem} /> : null}
          {tab === 'search' ? <SearchScreen onOpenItem={openItem} /> : null}
          {tab === 'feed' ? <FeedScreen onOpenItem={openItem} /> : null}
          {tab === 'profile' ? (
            <ProfileScreen
              onEdit={() => setRoute('editProfile')}
              onLogout={() => setRoute('login')}
            />
          ) : null}
          {tab === 'settings' ? <SettingsScreen /> : null}
          <TabBar tab={tab} onChange={setTab} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});
