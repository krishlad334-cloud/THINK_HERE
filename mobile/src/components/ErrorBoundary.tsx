import * as Updates from 'expo-updates';
import { AlertTriangle, RefreshCw } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Top-level error boundary so unexpected rendering crashes show a clean recovery screen
 * rather than terminating the Android app abruptly.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  handleRecover = async () => {
    this.setState({ hasError: false, message: '' });
    if (!__DEV__ && Updates.isEnabled) {
      await Updates.reloadAsync().catch(() => {});
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.wrap}>
          <View style={styles.iconBox}>
            <AlertTriangle size={28} color="#f59e0b" />
          </View>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.desc} numberOfLines={3}>
            {this.state.message}
          </Text>
          <Pressable onPress={this.handleRecover} style={styles.btn}>
            <RefreshCw size={16} color="#020617" />
            <Text style={styles.btnText}>Reload OverThink</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: '#0A0816',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  iconBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#F5F3FF',
    fontSize: 19,
    fontWeight: '900',
  },
  desc: {
    color: '#A9A4C8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  btn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#5EEAD4',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
  },
  btnText: {
    color: '#020617',
    fontSize: 14,
    fontWeight: '800',
  },
});
