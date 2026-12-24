import { Linking, Modal, SafeAreaView } from 'react-native';
import { WebView } from 'react-native-webview';
import { useCheckoutRequest } from '@/services/razorpay';
import { CHECKOUT_SCRIPT, type CheckoutOptions } from '@/services/razorpay.types';

const page = (options: CheckoutOptions) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="${CHECKOUT_SCRIPT}"></script><script>
var send = function (proof) { window.ReactNativeWebView.postMessage(JSON.stringify(proof)); };
var o = ${JSON.stringify(options).replace(/</g, '\\u003c')};
o.handler = send;
o.modal = { ondismiss: function () { send(null); } };
window.onload = function () { if (window.Razorpay) new Razorpay(o).open(); else send(null); };
</script>`;

/** Razorpay Checkout over the whole app. UPI apps open from their own links. */
export function RazorpayHost() {
  const request = useCheckoutRequest();
  if (!request) return null;
  return (
    <Modal visible animationType="slide" onRequestClose={() => request.done(null)}>
      <SafeAreaView style={{ flex: 1 }}>
        <WebView
          source={{ html: page(request.options), baseUrl: 'https://api.razorpay.com' }}
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={(r) => {
            if (/^(https?|about|data):/.test(r.url)) return true;
            Linking.openURL(r.url).catch(() => {});
            return false;
          }}
          onMessage={(e) => request.done(JSON.parse(e.nativeEvent.data))}
        />
      </SafeAreaView>
    </Modal>
  );
}
