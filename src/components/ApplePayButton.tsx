import   { useState, useEffect } from 'react';
//more info: https://applepaydemo.apple.com/apple-pay-js-api#requirements

const ApplePayButton = ({ amount = '1.00',  }) => {
    const [isApplePayAvailable, setIsApplePayAvailable] = useState(false);
    const [paymentResult, setPaymentResult] = useState<Record<string, string>|null>(null);
    // @ts-expect-error any
    const ApplePaySession = (window as any).ApplePaySession as typeof globalThis.ApplePaySession;
    useEffect(() => {
        const merchantIdentifier = 'merchant.test.deuna.io'
        // Verificar si Apple Pay está disponible
        if (typeof window !== 'undefined' && 'ApplePaySession' in window) {
            const AppleSession = (window as any).ApplePaySession;
            if (AppleSession.canMakePayments()) {
                setIsApplePayAvailable(true);
            }

            // @ts-expect-error any
            AppleSession.canMakePaymentsWithActiveCard(merchantIdentifier).then(function(canMakePayments) {
                console.log("Can make payments:", canMakePayments);
            });
        }
    }, []);


    const handleApplePayButtonClick = () => {
        try {
            // Configurar el request para Apple Pay
            const paymentRequest = {
                countryCode: 'US',
                currencyCode: 'USD',
                supportedNetworks: ['visa', 'masterCard', 'amex', 'discover'],
                merchantCapabilities: ['supports3DS'],
                total: {
                    label: 'DEUNA Payment',
                    amount: amount
                },
            };

            // Crear sesión de Apple Pay
            const session = new ApplePaySession(6, paymentRequest);

            // Evento: validación del merchant
            // @ts-expect-error any
            session.onvalidatemerchant = async (event) => {
                console.log('Validation URL:', event.validationURL);
                //https://developer.apple.com/documentation/apple_pay_on_the_web/applepaysession/1778021-onvalidatemerchant
                try {
                    // Llamar al endpoint local
                    const response = await fetch('/payment/wallet/credentials/f10cb08d-5270-4aa0-a1b5-007a5a760471/apple-pay/payment-session', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ validation_url: event.validationURL, domain: "main.d15age3ucwnxjs.amplifyapp.com" })
                    });

                    if (!response.ok) {
                        throw new Error(`Error validando: ${response.status}`);
                    }

                    const merchantSession = await response.json();
                    session.completeMerchantValidation(merchantSession);
                } catch (error) {
                    console.error('Error validando merchant:', error);
                    session.abort();
                }
            };

            // Evento: pago autorizado
            session.onpaymentauthorized = async (event:any) => {
                console.log('Pago autorizado:', event);
                const result = {
                    "status": ApplePaySession.STATUS_SUCCESS
                };
                // Capturar los datos completos del pago
                const paymentData = {
                    token: event.payment.token,
                    billingContact: event.payment.billingContact,
                    shippingContact: event.payment.shippingContact
                };

                // Guardar para mostrar en UI
                setPaymentResult(paymentData);

                // IMPORTANTE: Estos son los datos que necesita el backend
                try {
                    // Llamar al endpoint local
                    let createCardPayload = {
                        credential_source: "apple_pay",
                        apple_pay: event.payment
                    }
                    const responsePayment = await fetch('/api/users/a35851b1-b60b-419c-98c9-ef54e5625ae7/cards', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer eyJhbGciOiJSUzI1NiIsImtpZCI6IlZOUDlOVGM2SWdxVDhhYVRqYlFnOTRPa2wzZHgtLWZfQjdNdXdTNmYzdmMiLCJ0eXAiOiJKV1QifQ.eyJhY3QiOiJyZWFkIiwiYXVkIjpbImFkNTlmMzBjLWIwMjMtNGU5MC05ODRkLTE3NGU4ODgwOGNhNCJdLCJleHAiOjE3NzYwMDA0OTcsImV4dGVybmFsIjp0cnVlLCJpYXQiOjE3NzU3NDEyOTcsImlzcyI6ImFkNTlmMzBjLWIwMjMtNGU5MC05ODRkLTE3NGU4ODgwOGNhNCIsIm5ldHdvcmtfaWQiOiIxNzI2ZDFhMS1jNTIxLTQyNzktYmI0Mi1kNDJhNzZkN2MzYzkiLCJzdWIiOiJhMzU4NTFiMS1iNjBiLTQxOWMtOThjOS1lZjU0ZTU2MjVhZTciLCJ1c2VyX3JvbGUiOiJleHRlcm5hbCJ9.udfTCZm-HOcVic-RykMcqvB0VyiDwhkKiLOiO0B3U4ug-S1zPefoLlfoEYmOz2L_cCe52MORkjwC4w_UiaBLDx5kA0hIivqEAMycyVXXVnWG9YTy-UNV0xvzej0vmUDz20z_x3RduhJtIsDBm_M319l16B_wE-GyCILjhi0fLzgsJXFv9lysbZCVuOwOLU9geO3XxGAsujbE6A4wmPblY7nWVIMoKTSORDQAsg-35mkcZbIorV-_quEnM7Yrezg2CmRgbCD3Q0PSfpQ8Ci1TILwKHPx1QL9bZHq4G-lVyhY81S7dWC_gtI57QnXTVGW4bxG50hiI7F1UbQbFADtPAhblytmhXY_Zbsy0DuRrA0ryN754l3N3Wf8_hBkdn-BY6w-MVQdHz1eJhma-8IyoO502Vm97Vp5SmrtkhYio4e9rp_pcMJUd2DSwwKEecPlKSoQjzJyspMboC4M5lpNsFSZ5t2mtdRSKk0sC5Cs5GrVueuxTO0SsFqqIc37gogPApX3ZWxN-ON_N3L57TwkV8vQJr447UMQ9EAVXfJUt10El7pAug-UI0yArKFCmErQNSbI9ew7RAS_IYQujcSEofS764c41wOEgva2VzA7i6PQDxwGg85Z4SPbZQDlI2CvW4Km31nBB9YjAstm3VJUn2gzzo3Y9qYjSH0ZRiCl0S7Q' },
                        body: JSON.stringify(createCardPayload)
                    });

                    if (!responsePayment.ok) {
                        throw new Error(`Error validando: ${responsePayment.status}`);
                    }

                    const paymentResult = await responsePayment.json();

                    console.log("decrypted_data:", paymentResult);
                    // Completar el pago como exitoso para el PoC
                    session.completePayment(result);
                } catch (error) {
                    console.error('Error validando merchant:', error);
                    session.abort();
                }

                
            };

            // Evento: cancelación
            session.oncancel = (event:Record<string, string>) => {
                console.log('Apple Pay sesión cancelada', event);
            };

            // Iniciar la sesión
            session.begin();

        } catch (error) {
            console.error('Error al iniciar Apple Pay:', error);
        }
    };

    if (!isApplePayAvailable) {
        return <div>Apple Pay no está disponible en este dispositivo/navegador</div>;
    }

    return (
        <div className="apple-pay-container">


            <button
                onClick={handleApplePayButtonClick}
                className="apple-pay-button"
                style={{
                    backgroundColor: 'black',
                    color: 'white',
                    padding: '10px 20px',
                    borderRadius: '5px',
                    border: 'none',
                    cursor: 'pointer'
                }}
            >
                Pagar con Apple Pay
            </button>


            {paymentResult && (
                <div className="payment-result">
                    <h3>Datos capturados (para backend):</h3>
                    <pre>{JSON.stringify(paymentResult, null, 2)}</pre>
                </div>
            )}
        </div>
    );
};

export default ApplePayButton;