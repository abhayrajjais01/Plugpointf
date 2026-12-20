/**
 * Utility functions for the PlugPoint application.
 */

/**
 * Ensures that the Razorpay SDK script is loaded and window.Razorpay is available.
 */
let razorpayLoadPromise: Promise<void> | null = null;

export function ensureRazorpayLoaded(): Promise<void> {
  if ((window as any).Razorpay) {
    return Promise.resolve();
  }

  if (razorpayLoadPromise) {
    return razorpayLoadPromise;
  }

  razorpayLoadPromise = new Promise<void>((resolve, reject) => {
    // Find the script tag in the DOM
    const script = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (!script) {
      // If it doesn't exist, create it
      const newScript = document.createElement("script");
      newScript.src = "https://checkout.razorpay.com/v1/checkout.js";
      newScript.async = true;
      const fail = (message: string) => {
        clearTimeout(timer);
        razorpayLoadPromise = null;
        // Remove the failed tag so a retry adds a fresh one instead of waiting on this one
        newScript.remove();
        reject(new Error(message));
      };
      // Give up if Razorpay never answers, so the Pay button doesn't spin forever
      const timer = setTimeout(
        () => fail("The payment service is taking too long to load. Please try again."),
        15_000
      );
      newScript.onload = () => {
        clearTimeout(timer);
        resolve();
      };
      newScript.onerror = () => fail("Failed to load Razorpay SDK");
      document.body.appendChild(newScript);
      return;
    }

    // If it exists but isn't loaded yet, attach event listeners
    let interval: any = null;

    const handleLoad = () => {
      if (interval) clearInterval(interval);
      resolve();
      script.removeEventListener("load", handleLoad);
      script.removeEventListener("error", handleError);
    };

    const handleError = () => {
      razorpayLoadPromise = null;
      if (interval) clearInterval(interval);
      reject(new Error("Failed to load Razorpay SDK"));
      script.removeEventListener("load", handleLoad);
      script.removeEventListener("error", handleError);
    };

    script.addEventListener("load", handleLoad);
    script.addEventListener("error", handleError);

    // Fallback: in case onload already fired but window.Razorpay wasn't checked yet
    let attempts = 0;
    interval = setInterval(() => {
      if ((window as any).Razorpay) {
        clearInterval(interval);
        resolve();
      } else if (attempts > 50) { // 5 seconds timeout
        clearInterval(interval);
        razorpayLoadPromise = null;
        reject(new Error("Timeout loading Razorpay SDK"));
      }
      attempts++;
    }, 100);
  });

  return razorpayLoadPromise;
}
