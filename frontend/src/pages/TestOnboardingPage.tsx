import React from 'react'
import OnboardingFlow from '@/components/OnboardingFlow'

const TestOnboardingPage: React.FC = () => {
  const handleComplete = () => {
    console.log('Onboarding completed!')
    alert('Onboarding completed!')
  }

  return (
    <div>
      <OnboardingFlow onComplete={handleComplete} />
    </div>
  )
}

export default TestOnboardingPage