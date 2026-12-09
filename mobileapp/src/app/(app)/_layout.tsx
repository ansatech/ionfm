import { View } from 'react-native';
import { Stack } from 'expo-router';

import { Toast } from '@/components/ui';
import { DataProvider, useData } from '@/lib/data';
import { C } from '@/lib/theme';

function AppToast() {
  const { toast } = useData();
  return <Toast text={toast} />;
}

export default function AppLayout() {
  return (
    <DataProvider>
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.ground } }}>
          <Stack.Screen name="index" options={{ animation: 'none' }} />
          <Stack.Screen name="clients/index" options={{ animation: 'none' }} />
          <Stack.Screen name="me" options={{ animation: 'none' }} />
        </Stack>
        <AppToast />
      </View>
    </DataProvider>
  );
}
