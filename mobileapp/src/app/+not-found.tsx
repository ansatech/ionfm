import { Redirect } from 'expo-router';

// Unknown links open the app's start page (the sign-in screen when signed out).
export default function NotFound() {
  return <Redirect href="/" />;
}
