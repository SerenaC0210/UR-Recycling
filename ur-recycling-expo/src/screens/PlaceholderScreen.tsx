import { StyleSheet, Text, View } from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { colors } from '../theme/colors';

type Props = {
  title: string;
  onBack: () => void;
};

export function PlaceholderScreen({ title, onBack }: Props) {
  return (
    <View style={styles.container}>
      <AppHeader onBack={onBack} />
      <View style={styles.center}>
        <Text style={styles.title}>{title}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 16,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.green,
  },
});
