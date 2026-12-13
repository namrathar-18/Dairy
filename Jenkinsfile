// Lab 7: Declarative Jenkins pipeline - test -> build -> scan -> deploy -> verify
pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '10'))
  }

  // Jenkins runs on localhost, so GitHub cannot call a webhook: poll the repo every ~2 minutes
  triggers { pollSCM('H/2 * * * *') }

  environment {
    IMAGE_TAG = "1.0.${env.BUILD_NUMBER}"
    COMPOSE_PROJECT = 'dairy-jenkins'
    WEB_PORT = '8082'     // different ports so it does not clash with your local docker compose run
    API_PORT = '3002'
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
        sh 'git log -1 --oneline'
      }
    }

    stage('Unit tests') {
      steps {
        // the Dockerfile has a "test" stage that runs npm test
        sh 'docker build --target test -t dairy-api:test backend'
      }
    }

    stage('Build images') {
      steps {
        sh '''
          docker build -t dairy-api:${IMAGE_TAG} backend
          docker build -t dairy-web:${IMAGE_TAG} frontend
          docker images | grep dairy-
        '''
      }
    }

    stage('Security scan') {
      steps {
        sh '''
          docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
            aquasec/trivy:latest image --severity HIGH,CRITICAL --exit-code 0 dairy-api:${IMAGE_TAG}
        '''
      }
    }

    stage('Deploy') {
      steps {
        sh '''
          docker compose -p ${COMPOSE_PROJECT} up -d --no-build --wait
          docker compose -p ${COMPOSE_PROJECT} ps
        '''
      }
    }

    stage('Verify') {
      steps {
        sh '''
          docker compose -p ${COMPOSE_PROJECT} exec -T web wget -qO- http://127.0.0.1:8080/healthz
          docker compose -p ${COMPOSE_PROJECT} exec -T web wget -qO- http://127.0.0.1:8080/api/health
        '''
      }
    }
  }

  post {
    success { echo "Deployed Dairy ${IMAGE_TAG} -> http://localhost:8082" }
    failure { sh 'docker compose -p ${COMPOSE_PROJECT} logs --tail=50 || true' }
  }
}
