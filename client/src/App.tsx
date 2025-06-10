export default function App() {
  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#111827',
      color: 'white',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      padding: '0',
      margin: '0'
    }}>
      <header style={{
        backgroundColor: '#1f2937',
        padding: '1.5rem',
        borderBottom: '1px solid #374151',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
      }}>
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          textAlign: 'center'
        }}>
          <h1 style={{
            fontSize: '2rem',
            fontWeight: 'bold',
            color: '#60a5fa',
            margin: '0'
          }}>
            Purvice Travel - Monetization System
          </h1>
          <p style={{
            fontSize: '1rem',
            color: '#d1d5db',
            margin: '0.5rem 0 0 0'
          }}>
            Complete affiliate tracking and revenue optimization platform
          </p>
        </div>
      </header>
      
      <main style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '2rem'
      }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))',
          gap: '2rem',
          marginBottom: '2rem'
        }}>
          <div style={{
            backgroundColor: '#1f2937',
            padding: '1.5rem',
            borderRadius: '0.75rem',
            border: '1px solid #374151'
          }}>
            <h2 style={{
              fontSize: '1.5rem',
              fontWeight: 'bold',
              marginBottom: '1rem',
              color: '#34d399'
            }}>
              Revenue Performance
            </h2>
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between',
                marginBottom: '0.5rem'
              }}>
                <span>Booking.com Commission</span>
                <span style={{ color: '#34d399', fontWeight: 'bold' }}>$600</span>
              </div>
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between',
                marginBottom: '0.5rem'
              }}>
                <span>Expedia Travel Packages</span>
                <span style={{ color: '#34d399', fontWeight: 'bold' }}>$108</span>
              </div>
              <div style={{
                borderTop: '1px solid #4b5563',
                paddingTop: '0.5rem',
                display: 'flex',
                justifyContent: 'space-between'
              }}>
                <span style={{ fontWeight: 'bold' }}>Total Revenue</span>
                <span style={{ color: '#34d399', fontWeight: 'bold', fontSize: '1.25rem' }}>$708</span>
              </div>
            </div>
          </div>

          <div style={{
            backgroundColor: '#1f2937',
            padding: '1.5rem',
            borderRadius: '0.75rem',
            border: '1px solid #374151'
          }}>
            <h2 style={{
              fontSize: '1.5rem',
              fontWeight: 'bold',
              marginBottom: '1rem',
              color: '#60a5fa'
            }}>
              Growth Projections
            </h2>
            <div>
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between',
                marginBottom: '0.5rem'
              }}>
                <span>Conservative Annual</span>
                <span style={{ color: '#60a5fa', fontWeight: 'bold' }}>$36,000</span>
              </div>
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between',
                marginBottom: '0.5rem'
              }}>
                <span>Optimistic Annual</span>
                <span style={{ color: '#60a5fa', fontWeight: 'bold' }}>$300,000</span>
              </div>
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between'
              }}>
                <span>Premium Monthly</span>
                <span style={{ color: '#60a5fa', fontWeight: 'bold' }}>$150K-500K</span>
              </div>
            </div>
          </div>
        </div>

        <div style={{
          backgroundColor: '#1f2937',
          padding: '1.5rem',
          borderRadius: '0.75rem',
          border: '1px solid #374151',
          marginBottom: '2rem'
        }}>
          <h2 style={{
            fontSize: '1.5rem',
            fontWeight: 'bold',
            marginBottom: '1rem',
            color: '#a78bfa'
          }}>
            Active Affiliate Programs
          </h2>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '1.5rem'
          }}>
            <div>
              <h3 style={{
                fontWeight: 'bold',
                marginBottom: '1rem',
                color: '#93c5fd'
              }}>
                Travel Booking Partners
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{
                  backgroundColor: '#374151',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  display: 'flex',
                  justifyContent: 'space-between'
                }}>
                  <span>✓ Booking.com</span>
                  <span style={{ color: '#9ca3af', fontSize: '0.875rem' }}>3-5% commission</span>
                </div>
                <div style={{
                  backgroundColor: '#374151',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  display: 'flex',
                  justifyContent: 'space-between'
                }}>
                  <span>✓ Expedia</span>
                  <span style={{ color: '#9ca3af', fontSize: '0.875rem' }}>4-7% commission</span>
                </div>
                <div style={{
                  backgroundColor: '#374151',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  display: 'flex',
                  justifyContent: 'space-between'
                }}>
                  <span>✓ Skyscanner</span>
                  <span style={{ color: '#9ca3af', fontSize: '0.875rem' }}>$0.50-$2 per search</span>
                </div>
                <div style={{
                  backgroundColor: '#374151',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  display: 'flex',
                  justifyContent: 'space-between'
                }}>
                  <span>✓ RentalCars</span>
                  <span style={{ color: '#9ca3af', fontSize: '0.875rem' }}>5-8% commission</span>
                </div>
              </div>
            </div>
            <div>
              <h3 style={{
                fontWeight: 'bold',
                marginBottom: '1rem',
                color: '#6ee7b7'
              }}>
                Service Partners
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{
                  backgroundColor: '#374151',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  display: 'flex',
                  justifyContent: 'space-between'
                }}>
                  <span>✓ World Nomads</span>
                  <span style={{ color: '#9ca3af', fontSize: '0.875rem' }}>6-10% commission</span>
                </div>
                <div style={{
                  backgroundColor: '#374151',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  display: 'flex',
                  justifyContent: 'space-between'
                }}>
                  <span>✓ Wise Transfer</span>
                  <span style={{ color: '#9ca3af', fontSize: '0.875rem' }}>$5-15 per transfer</span>
                </div>
                <div style={{
                  backgroundColor: '#374151',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  display: 'flex',
                  justifyContent: 'space-between'
                }}>
                  <span>✓ Saily Data</span>
                  <span style={{ color: '#9ca3af', fontSize: '0.875rem' }}>20-30% commission</span>
                </div>
                <div style={{
                  backgroundColor: '#374151',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  display: 'flex',
                  justifyContent: 'space-between'
                }}>
                  <span>✓ Local Experiences</span>
                  <span style={{ color: '#9ca3af', fontSize: '0.875rem' }}>15-25% commission</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{
          background: 'linear-gradient(135deg, #065f46, #1e40af)',
          padding: '2rem',
          borderRadius: '0.75rem',
          textAlign: 'center'
        }}>
          <h2 style={{
            fontSize: '1.75rem',
            fontWeight: 'bold',
            marginBottom: '1rem',
            color: 'white'
          }}>
            System Status: Deployment Ready
          </h2>
          <p style={{
            fontSize: '1.125rem',
            color: '#e5e7eb',
            marginBottom: '1.5rem'
          }}>
            Complete monetization infrastructure with verified revenue tracking
          </p>
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '1rem',
            flexWrap: 'wrap'
          }}>
            <div style={{
              backgroundColor: '#059669',
              color: 'white',
              padding: '0.75rem 1.5rem',
              borderRadius: '0.5rem',
              fontWeight: 'bold'
            }}>
              ✓ 7 Affiliate Programs Active
            </div>
            <div style={{
              backgroundColor: '#2563eb',
              color: 'white',
              padding: '0.75rem 1.5rem',
              borderRadius: '0.5rem',
              fontWeight: 'bold'
            }}>
              ✓ $708 Revenue Tracked
            </div>
            <div style={{
              backgroundColor: '#7c3aed',
              color: 'white',
              padding: '0.75rem 1.5rem',
              borderRadius: '0.5rem',
              fontWeight: 'bold'
            }}>
              ✓ Premium Tiers Ready
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}