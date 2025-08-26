import React from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Link } from 'react-router-dom'
import { MessageCircle, User, CheckCircle } from 'lucide-react'

const DashboardPage: React.FC = () => {
  const { user } = useAuth()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Welcome Section */}
      <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Welcome back, {user?.full_name || user?.username}!
            </h1>
            <p className="text-gray-600 mt-1">
              Your career assistant is ready to help you succeed.
            </p>
          </div>
          {user?.profile_completed && (
            <div className="flex items-center text-green-600">
              <CheckCircle className="w-5 h-5 mr-2" />
              <span className="text-sm font-medium">Profile Complete</span>
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <Link
          to="/chat"
          className="bg-white rounded-lg shadow-sm p-6 hover:shadow-md transition-shadow"
        >
          <div className="flex items-center">
            <div className="bg-blue-100 rounded-lg p-3">
              <MessageCircle className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-lg font-medium text-gray-900">Start Chatting</h3>
              <p className="text-gray-600">Get career advice and job recommendations</p>
            </div>
          </div>
        </Link>

        <Link
          to="/profile"
          className="bg-white rounded-lg shadow-sm p-6 hover:shadow-md transition-shadow"
        >
          <div className="flex items-center">
            <div className="bg-green-100 rounded-lg p-3">
              <User className="w-6 h-6 text-green-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-lg font-medium text-gray-900">View Profile</h3>
              <p className="text-gray-600">Manage your career information</p>
            </div>
          </div>
        </Link>
      </div>

      {/* Profile Summary */}
      {user && (
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Profile Summary</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-sm font-medium text-gray-700">Current Role</h3>
              <p className="text-lg text-gray-900 mt-1">
                {user.current_role || 'Not specified'}
              </p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-sm font-medium text-gray-700">Experience</h3>
              <p className="text-lg text-gray-900 mt-1">
                {user.years_of_experience} years
              </p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-sm font-medium text-gray-700">Skills</h3>
              <p className="text-lg text-gray-900 mt-1">
                {user.skills?.length || 0} skills
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default DashboardPage