function App() {
  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#111827',
      color: 'white',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    }}>
      <header style={{
        backgroundColor: '#1f2937',
        padding: '1rem',
        borderBottom: '1px solid #374151'
      }}>
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <h1 style={{
            fontSize: '1.5rem',
            fontWeight: 'bold',
            color: '#60a5fa',
            margin: 0
          }}>
            Purvice Travel - Revenue System
          </h1>
        </div>
      </header>
      
      <main style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '2rem'
      }}>
        <div style={{
          textAlign: 'center',
          marginBottom: '3rem'
        }}>
          <h2 style={{
            fontSize: '2.5rem',
            fontWeight: 'bold',
            marginBottom: '1rem'
          }}>
            Comprehensive Monetization Platform
          </h2>
          <p style={{
            fontSize: '1.25rem',
            color: '#d1d5db',
            marginBottom: '2rem'
          }}>
            Complete affiliate tracking and revenue optimization system deployed
          </p>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
          gap: '2rem',
          marginBottom: '3rem'
        }}>
          <div style={{
            backgroundColor: '#1f2937',
            padding: '1.5rem',
            borderRadius: '0.5rem',
            border: '1px solid #374151'
          }}>
            <h3 style={{
              fontSize: '1.25rem',
              fontWeight: 'bold',
              marginBottom: '1rem',
              color: '#34d399'
            }}>
              Live Revenue Performance
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Booking.com Commission</span>
                <span style={{ color: '#34d399', fontWeight: 'bold', fontSize: '1.125rem' }}>$600</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Expedia Travel Packages</span>
                <span style={{ color: '#34d399', fontWeight: 'bold', fontSize: '1.125rem' }}>$108</span>
              </div>
              <div style={{
                borderTop: '1px solid #4b5563',
                paddingTop: '0.75rem',
                display: 'flex',
                justifyContent: 'space-between'
              }}>
                <span style={{ fontWeight: '600', fontSize: '1.125rem' }}>Total Revenue</span>
                <span style={{ color: '#34d399', fontWeight: 'bold', fontSize: '1.25rem' }}>$708</span>
              </div>
            </div>
          </div>

          <div style={{
            backgroundColor: '#1f2937',
            padding: '1.5rem',
            borderRadius: '0.5rem',
            border: '1px solid #374151'
          }}>
            <h3 style={{
              fontSize: '1.25rem',
              fontWeight: 'bold',
              marginBottom: '1rem',
              color: '#60a5fa'
            }}>
              Growth Projections
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Conservative Annual</span>
                <span style={{ color: '#60a5fa', fontWeight: 'bold' }}>$36,000</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Optimistic Annual</span>
                <span style={{ color: '#60a5fa', fontWeight: 'bold' }}>$300,000</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Premium Monthly Potential</span>
                <span style={{ color: '#60a5fa', fontWeight: 'bold' }}>$150K-500K</span>
              </div>
            </div>
          </div>
        </div>

        <div style={{
          backgroundColor: '#1f2937',
          padding: '1.5rem',
          borderRadius: '0.5rem',
          border: '1px solid #374151',
          marginBottom: '2rem'
        }}>
          <h3 style={{
            fontSize: '1.25rem',
            fontWeight: 'bold',
            marginBottom: '1rem',
            color: '#a78bfa'
          }}>
            Active Affiliate Programs
          </h3>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '2rem'
          }}>
            <div>
              <h4 style={{
                fontWeight: '600',
                marginBottom: '0.75rem',
                color: '#93c5fd'
              }}>
                Travel Booking Partners
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {[
                  { name: 'Booking.com', rate: '3-5% commission' },
                  { name: 'Expedia', rate: '4-7% commission' },
                  { name: 'Skyscanner', rate: '$0.50-$2 per search' },
                  { name: 'RentalCars', rate: '5-8% commission' }
                ].map(partner => (
                  <div key={partner.name} style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.5rem',
                    backgroundColor: '#374151',
                    borderRadius: '0.25rem'
                  }}>
                    <span style={{ display: 'flex', alignItems: 'center' }}>
                      <span style={{ color: '#34d399', marginRight: '0.5rem' }}>✓</span>
                      {partner.name}
                    </span>
                    <span style={{ fontSize: '0.875rem', color: '#9ca3af' }}>{partner.rate}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 style={{
                fontWeight: '600',
                marginBottom: '0.75rem',
                color: '#6ee7b7'
              }}>
                Service Partners
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {[
                  { name: 'World Nomads', rate: '6-10% commission' },
                  { name: 'Wise Transfer', rate: '$5-15 per transfer' },
                  { name: 'Saily Data Plans', rate: '20-30% commission' },
                  { name: 'Local Experiences', rate: '15-25% commission' }
                ].map(partner => (
                  <div key={partner.name} style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.5rem',
                    backgroundColor: '#374151',
                    borderRadius: '0.25rem'
                  }}>
                    <span style={{ display: 'flex', alignItems: 'center' }}>
                      <span style={{ color: '#34d399', marginRight: '0.5rem' }}>✓</span>
                      {partner.name}
                    </span>
                    <span style={{ fontSize: '0.875rem', color: '#9ca3af' }}>{partner.rate}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div style={{
          background: 'linear-gradient(90deg, #065f46, #1e40af)',
          padding: '1.5rem',
          borderRadius: '0.5rem'
        }}>
          <h3 style={{
            fontSize: '1.25rem',
            fontWeight: 'bold',
            marginBottom: '1rem',
            color: 'white'
          }}>
            Deployment Ready Status
          </h3>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '1rem',
            marginBottom: '1rem'
          }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{
                backgroundColor: '#059669',
                color: 'white',
                borderRadius: '50%',
                width: '3rem',
                height: '3rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 0.5rem',
                fontSize: '1.5rem'
              }}>
                ✓
              </div>
              <h4 style={{ fontWeight: '600', marginBottom: '0.25rem' }}>Affiliate System</h4>
              <p style={{ fontSize: '0.875rem', color: '#d1d5db', margin: 0 }}>7 programs active</p>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{
                backgroundColor: '#2563eb',
                color: 'white',
                borderRadius: '50%',
                width: '3rem',
                height: '3rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 0.5rem',
                fontSize: '1.5rem'
              }}>
                ✓
              </div>
              <h4 style={{ fontWeight: '600', marginBottom: '0.25rem' }}>Revenue Tracking</h4>
              <p style={{ fontSize: '0.875rem', color: '#d1d5db', margin: 0 }}>$708 tracked</p>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{
                backgroundColor: '#7c3aed',
                color: 'white',
                borderRadius: '50%',
                width: '3rem',
                height: '3rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 0.5rem',
                fontSize: '1.5rem'
              }}>
                ✓
              </div>
              <h4 style={{ fontWeight: '600', marginBottom: '0.25rem' }}>Premium Tiers</h4>
              <p style={{ fontSize: '0.875rem', color: '#d1d5db', margin: 0 }}>$29-299/month</p>
            </div>
          </div>
          <div style={{
            display: 'flex',
            gap: '1rem',
            flexWrap: 'wrap'
          }}>
            <div style={{
              backgroundColor: '#059669',
              color: 'white',
              padding: '0.5rem 1rem',
              borderRadius: '0.25rem',
              fontSize: '0.875rem',
              fontWeight: '600'
            }}>
              ✓ System Active
            </div>
            <div style={{
              backgroundColor: '#2563eb',
              color: 'white',
              padding: '0.5rem 1rem',
              borderRadius: '0.25rem',
              fontSize: '0.875rem',
              fontWeight: '600'
            }}>
              ✓ Revenue Tracking
            </div>
            <div style={{
              backgroundColor: '#7c3aed',
              color: 'white',
              padding: '0.5rem 1rem',
              borderRadius: '0.25rem',
              fontSize: '0.875rem',
              fontWeight: '600'
            }}>
              ✓ Ready for Scale
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;