FROM nginx:1.27-alpine
# Change the port with PORT (Cloud Run, Render etc. set it themselves)
ENV PORT=8080
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY game/ /usr/share/nginx/html/
EXPOSE 8080
