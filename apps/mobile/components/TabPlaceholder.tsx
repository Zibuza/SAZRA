import { StyleSheet, Text, View } from 'react-native';

/** Empty placeholder for a tab screen until its feature lands. */
export default function TabPlaceholder({ title }: { title: string }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.separator} />
      <Text style={styles.hint}>Coming soon</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  separator: {
    marginVertical: 24,
    height: 1,
    width: '80%',
    backgroundColor: '#eee',
  },
  hint: {
    fontSize: 14,
    opacity: 0.5,
  },
});
