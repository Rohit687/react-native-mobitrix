import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Button, Field, Screen, Title, Body } from '../components/ui';
import { FEED, SEARCHABLE } from '../data';
import { getCurrentUser, logout, updateProfile } from '../store';
import { colors } from '../theme';

export type TabName = 'home' | 'search' | 'feed' | 'profile' | 'settings';

export function TabBar({
  tab,
  onChange,
}: {
  tab: TabName;
  onChange: (tab: TabName) => void;
}) {
  const tabs: TabName[] = ['home', 'search', 'feed', 'profile', 'settings'];
  return (
    <View style={styles.tabBar} testID="tab-bar" accessibilityLabel="tab-bar">
      {tabs.map((name) => (
        <Pressable
          key={name}
          testID={`tab-${name}`}
          accessibilityLabel={`tab-${name}`}
          accessibilityRole="button"
          accessible
          onPress={() => onChange(name)}
          style={styles.tab}
        >
          <Text style={[styles.tabText, tab === name && styles.tabActive]}>
            {name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function HomeScreen({
  onOpenItem,
}: {
  onOpenItem: (id: string) => void;
}) {
  const user = getCurrentUser();
  return (
    <Screen testID="home-screen">
      <Title>Home</Title>
      <Body>Hello {user?.name ?? 'guest'}</Body>
      <ScrollView testID="home-scroll" accessibilityLabel="home-scroll">
        {FEED.slice(0, 8).map((item) => (
          <Pressable
            key={item.id}
            testID={`home-card-${item.id}`}
            accessibilityLabel={`home-card-${item.id}`}
            onPress={() => onOpenItem(item.id)}
            style={styles.card}
          >
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardBody}>{item.body}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}

export function SearchScreen({
  onOpenItem,
}: {
  onOpenItem: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const results = useMemo(
    () =>
      SEARCHABLE.filter((item) =>
        item.toLowerCase().includes(query.trim().toLowerCase())
      ),
    [query]
  );
  return (
    <Screen testID="search-screen">
      <Title>Search</Title>
      <Field
        testID="search-input"
        placeholder="Search"
        value={query}
        onChangeText={setQuery}
      />
      <ScrollView testID="search-list" accessibilityLabel="search-list">
        {results.map((item, index) => (
          <Pressable
            key={item}
            testID={`search-result-${index + 1}`}
            accessibilityLabel={`search-result-${index + 1}`}
            onPress={() => onOpenItem(`item-${index + 1}`)}
            style={styles.card}
          >
            <Text style={styles.cardTitle}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}

export function FeedScreen({
  onOpenItem,
}: {
  onOpenItem: (id: string) => void;
}) {
  return (
    <Screen testID="feed-screen">
      <Title>Feed</Title>
      <ScrollView testID="feed-list" accessibilityLabel="feed-list">
        {FEED.map((item) => (
          <Pressable
            key={item.id}
            testID={`feed-item-${item.id}`}
            accessibilityLabel={`feed-item-${item.id}`}
            onPress={() => onOpenItem(item.id)}
            style={styles.card}
          >
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardBody}>{item.body}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}

export function ItemScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const item = FEED.find((entry) => entry.id === id) ?? FEED[0];
  return (
    <Screen testID="item-screen">
      <Title>{item?.title}</Title>
      <Body>{item?.body}</Body>
      <Button testID="item-back" title="Back" onPress={onBack} />
    </Screen>
  );
}

export function ProfileScreen({
  onEdit,
  onLogout,
}: {
  onEdit: () => void;
  onLogout: () => void;
}) {
  const user = getCurrentUser();
  return (
    <Screen testID="profile-screen">
      <Title>Profile</Title>
      <Text
        testID="profile-name"
        accessibilityLabel="profile-name"
        style={styles.cardTitle}
      >
        {user?.name}
      </Text>
      <Body>{user?.email}</Body>
      <Body>{user?.bio}</Body>
      <Button testID="profile-edit" title="Edit profile" onPress={onEdit} />
      <Button
        testID="profile-logout"
        title="Log out"
        tone="danger"
        onPress={() => {
          logout();
          onLogout();
        }}
      />
    </Screen>
  );
}

export function EditProfileScreen({ onDone }: { onDone: () => void }) {
  const user = getCurrentUser();
  const [name, setName] = useState(user?.name ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  return (
    <Screen testID="edit-profile-screen">
      <Title>Edit profile</Title>
      <Button
        testID="edit-save"
        title="Save"
        onPress={() => {
          updateProfile({ name, bio });
          onDone();
        }}
      />
      <Field testID="edit-name" value={name} onChangeText={setName} />
      <Field testID="edit-bio" value={bio} onChangeText={setBio} />
    </Screen>
  );
}

export function SettingsScreen() {
  const [notifications, setNotifications] = useState(true);
  const [dark, setDark] = useState(true);
  return (
    <Screen testID="settings-screen">
      <Title>Settings</Title>
      <ScrollView testID="settings-scroll" accessibilityLabel="settings-scroll">
        <View style={styles.row}>
          <Text style={styles.cardTitle}>Notifications</Text>
          <Switch
            testID="settings-notifications"
            accessibilityLabel="settings-notifications"
            value={notifications}
            onValueChange={setNotifications}
          />
        </View>
        <View style={styles.row}>
          <Text style={styles.cardTitle}>Dark mode</Text>
          <Switch
            testID="settings-dark"
            accessibilityLabel="settings-dark"
            value={dark}
            onValueChange={setDark}
          />
        </View>
        {FEED.slice(0, 12).map((item) => (
          <View key={item.id} style={styles.card}>
            <Text style={styles.cardBody}>{item.body}</Text>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.tab,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    paddingBottom: 18,
    paddingTop: 10,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
  },
  tabText: {
    color: colors.muted,
    textTransform: 'capitalize',
    fontSize: 12,
  },
  tabActive: {
    color: colors.accent,
    fontWeight: '700',
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  cardBody: {
    color: colors.muted,
    marginTop: 4,
  },
  row: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
